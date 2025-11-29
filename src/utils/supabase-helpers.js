import supabase from '../config/supabase.js';

/**
 * Get character linked to Discord user in a campaign
 *
 * @param {string} campaignId - Campaign UUID
 * @param {string} discordUserId - Discord user ID (snowflake)
 * @returns {Object|null} Player object or null
 */
export async function getLinkedCharacter(campaignId, discordUserId) {
  const { data, error } = await supabase
    .from('players')
    .select('*')
    .eq('campaign_id', campaignId)
    .eq('discord_user_id', discordUserId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      // No rows returned
      return null;
    }
    throw error;
  }

  return data;
}

/**
 * Link Discord user to a character
 *
 * @param {string} campaignId - Campaign UUID
 * @param {string} characterName - Character name
 * @param {string} discordUserId - Discord user ID
 * @returns {Object} Updated player object
 */
export async function linkCharacter(campaignId, characterName, discordUserId) {
  // First check if character exists
  const { data: existing, error: findError } = await supabase
    .from('players')
    .select('*')
    .eq('campaign_id', campaignId)
    .ilike('name', characterName)
    .single();

  if (findError) {
    if (findError.code === 'PGRST116') {
      throw new Error(`Character "${characterName}" not found in this campaign. Ask your DM to add it in the web app first.`);
    }
    throw findError;
  }

  // Check if already linked to someone else
  if (existing.discord_user_id && existing.discord_user_id !== discordUserId) {
    throw new Error(`Character "${characterName}" is already linked to another Discord user.`);
  }

  // Update the link
  const { data, error } = await supabase
    .from('players')
    .update({ discord_user_id: discordUserId })
    .eq('campaign_id', campaignId)
    .eq('name', existing.name)
    .select()
    .single();

  if (error) throw error;

  return data;
}

/**
 * Unlink Discord user from their character in a campaign
 *
 * @param {string} campaignId - Campaign UUID
 * @param {string} discordUserId - Discord user ID
 * @returns {boolean} Success
 */
export async function unlinkCharacter(campaignId, discordUserId) {
  const { error } = await supabase
    .from('players')
    .update({ discord_user_id: null })
    .eq('campaign_id', campaignId)
    .eq('discord_user_id', discordUserId);

  if (error) throw error;

  return true;
}

/**
 * Get all items assigned to a character
 *
 * @param {string} campaignId - Campaign UUID
 * @param {string} characterName - Character name
 * @returns {Array} Items array
 */
export async function getCharacterInventory(campaignId, characterName) {
  const { data, error } = await supabase
    .from('items')
    .select('*')
    .eq('campaign_id', campaignId)
    .eq('assigned_to', characterName)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data || [];
}

/**
 * Get party loot pool (unassigned items)
 *
 * @param {string} campaignId - Campaign UUID
 * @returns {Array} Items array
 */
export async function getPartyLoot(campaignId) {
  const { data, error } = await supabase
    .from('items')
    .select('*')
    .eq('campaign_id', campaignId)
    .or('assigned_to.is.null,status.eq.incoming')
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data || [];
}

/**
 * Add item to party loot pool
 *
 * @param {string} campaignId - Campaign UUID
 * @param {Object} itemData - Item data {name, value, is_treasure, consumable, charges, notes}
 * @returns {Object} Created item
 */
export async function addItem(campaignId, itemData) {
  const { data, error } = await supabase
    .from('items')
    .insert({
      campaign_id: campaignId,
      name: itemData.name,
      value: itemData.value || 0,
      original_value: itemData.value || 0,
      is_treasure: itemData.is_treasure ?? false,
      consumable: itemData.consumable ?? false,
      charges: itemData.charges || null,
      notes: itemData.notes || null,
      status: 'incoming',
      assigned_to: null,
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

/**
 * Claim an item from party loot pool
 *
 * @param {string} campaignId - Campaign UUID
 * @param {number} itemId - Item ID
 * @param {string} characterName - Character claiming the item
 * @returns {Object} Updated item
 */
export async function claimItem(campaignId, itemId, characterName) {
  // Verify item exists and is unassigned
  const { data: item, error: findError } = await supabase
    .from('items')
    .select('*')
    .eq('campaign_id', campaignId)
    .eq('id', itemId)
    .single();

  if (findError) {
    if (findError.code === 'PGRST116') {
      throw new Error('Item not found.');
    }
    throw findError;
  }

  if (item.assigned_to && item.status !== 'incoming') {
    throw new Error(`This item is already assigned to ${item.assigned_to}.`);
  }

  // Assign item to character
  const { data, error } = await supabase
    .from('items')
    .update({
      assigned_to: characterName,
      status: 'assigned'
    })
    .eq('id', itemId)
    .select()
    .single();

  if (error) throw error;

  return data;
}

/**
 * Use a consumable item (decrement charges or remove)
 *
 * @param {string} campaignId - Campaign UUID
 * @param {number} itemId - Item ID
 * @param {string} characterName - Character using the item
 * @param {number} amount - Number of charges to use (default 1)
 * @returns {Object} Result {item, deleted}
 */
export async function useConsumable(campaignId, itemId, characterName, amount = 1) {
  // Get the item
  const { data: item, error: findError } = await supabase
    .from('items')
    .select('*')
    .eq('campaign_id', campaignId)
    .eq('id', itemId)
    .eq('assigned_to', characterName)
    .single();

  if (findError) {
    if (findError.code === 'PGRST116') {
      throw new Error('Item not found in your inventory.');
    }
    throw findError;
  }

  if (!item.consumable) {
    throw new Error(`${item.name} is not a consumable item.`);
  }

  // Handle charges
  if (item.charges !== null) {
    if (item.charges < amount) {
      throw new Error(`Not enough charges! ${item.name} has ${item.charges} charges remaining.`);
    }

    const newCharges = item.charges - amount;

    if (newCharges <= 0) {
      // Delete item (no charges left)
      const { error: deleteError } = await supabase
        .from('items')
        .delete()
        .eq('id', itemId);

      if (deleteError) throw deleteError;

      return { item, deleted: true };
    } else {
      // Update charges
      const { data, error } = await supabase
        .from('items')
        .update({ charges: newCharges })
        .eq('id', itemId)
        .select()
        .single();

      if (error) throw error;

      return { item: data, deleted: false };
    }
  } else {
    // No charges tracking - just delete the item
    const { error: deleteError } = await supabase
      .from('items')
      .delete()
      .eq('id', itemId);

    if (deleteError) throw deleteError;

    return { item, deleted: true };
  }
}

/**
 * Trade an item to another character
 *
 * @param {string} campaignId - Campaign UUID
 * @param {number} itemId - Item ID
 * @param {string} fromCharacter - Character giving the item
 * @param {string} toCharacter - Character receiving the item
 * @returns {Object} Updated item
 */
export async function tradeItem(campaignId, itemId, fromCharacter, toCharacter) {
  // Verify item belongs to fromCharacter
  const { data: item, error: findError } = await supabase
    .from('items')
    .select('*')
    .eq('campaign_id', campaignId)
    .eq('id', itemId)
    .eq('assigned_to', fromCharacter)
    .single();

  if (findError) {
    if (findError.code === 'PGRST116') {
      throw new Error('Item not found in your inventory.');
    }
    throw findError;
  }

  // Verify toCharacter exists
  const { data: targetPlayer, error: playerError } = await supabase
    .from('players')
    .select('*')
    .eq('campaign_id', campaignId)
    .ilike('name', toCharacter)
    .single();

  if (playerError) {
    if (playerError.code === 'PGRST116') {
      throw new Error(`Character "${toCharacter}" not found in this campaign.`);
    }
    throw playerError;
  }

  // Transfer item
  const { data, error } = await supabase
    .from('items')
    .update({ assigned_to: targetPlayer.name })
    .eq('id', itemId)
    .select()
    .single();

  if (error) throw error;

  return data;
}

/**
 * Get party fund for a campaign
 *
 * @param {string} campaignId - Campaign UUID
 * @returns {Object} Party fund object
 */
export async function getPartyFund(campaignId) {
  const { data, error } = await supabase
    .from('party_fund')
    .select('*')
    .eq('campaign_id', campaignId)
    .single();

  if (error) throw error;

  return data;
}

/**
 * Update character gold
 *
 * @param {string} campaignId - Campaign UUID
 * @param {string} characterName - Character name
 * @param {number} amount - Amount to add (negative to subtract)
 * @returns {Object} Updated player object
 */
export async function updateCharacterGold(campaignId, characterName, amount) {
  // Get current gold
  const { data: player } = await supabase
    .from('players')
    .select('gold')
    .eq('campaign_id', campaignId)
    .eq('name', characterName)
    .single();

  const newGold = (player?.gold || 0) + amount;

  if (newGold < 0) {
    throw new Error(`Not enough gold! ${characterName} only has ${player?.gold || 0}gp.`);
  }

  const { data, error } = await supabase
    .from('players')
    .update({ gold: newGold })
    .eq('campaign_id', campaignId)
    .eq('name', characterName)
    .select()
    .single();

  if (error) throw error;

  return data;
}

/**
 * Get all players in a campaign
 *
 * @param {string} campaignId - Campaign UUID
 * @returns {Array} Players array
 */
export async function getCampaignPlayers(campaignId) {
  const { data, error } = await supabase
    .from('players')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('name');

  if (error) throw error;

  return data || [];
}

/**
 * Search for items by name (fuzzy search)
 *
 * @param {string} campaignId - Campaign UUID
 * @param {string} query - Search query
 * @param {boolean} unassignedOnly - Only search unassigned items
 * @returns {Array} Matching items
 */
export async function searchItems(campaignId, query, unassignedOnly = false) {
  let queryBuilder = supabase
    .from('items')
    .select('*')
    .eq('campaign_id', campaignId)
    .ilike('name', `%${query}%`)
    .order('created_at', { ascending: false })
    .limit(10);

  if (unassignedOnly) {
    queryBuilder = queryBuilder.or('assigned_to.is.null,status.eq.incoming');
  }

  const { data, error } = await queryBuilder;

  if (error) throw error;

  return data || [];
}
