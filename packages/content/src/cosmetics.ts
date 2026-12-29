/** Clothes for the keeper, the lantern, the ribbon, the footprints and the globe. Only looks, never strength. */
import type { CosmeticDef, CosmeticSlot, Rarity } from '@game/core';

type Source = CosmeticDef['source'];
type Extra = Partial<Pick<CosmeticDef, 'unlockLevel' | 'rarity'>>;

/** Wearables are built in code by the app: apps/mobile/src/stage/keeper. */
const wear = (slot: CosmeticSlot, id: string, name: string, description: string, source: Source, extra: Extra = {}): CosmeticDef => ({
  id, slot, name, description, source, rarity: extra.rarity ?? rarityOf(source), style: { model: id }, ...(extra.unlockLevel ? { unlockLevel: extra.unlockLevel } : {}),
});
/** Effects are drawn by the app from colours and a name. */
const effect = (slot: CosmeticSlot, id: string, name: string, description: string, source: Source, fx: string, colors: string[], extra: Extra = {}): CosmeticDef => ({
  id, slot, name, description, source, rarity: extra.rarity ?? rarityOf(source), style: { fx, colors }, ...(extra.unlockLevel ? { unlockLevel: extra.unlockLevel } : {}),
});
const rarityOf = (s: Source): Rarity => (s === 'starter' ? 'common' : s === 'shop' ? 'uncommon' : s === 'event' || s === 'pass' ? 'epic' : 'rare');

export const cosmetics: CosmeticDef[] = [
  // ---------------------------------------------------------------- everybody starts with these
  wear('lantern', 'lantern-classic', 'Nana’s Lantern', 'Brass, a little dented, always warm.', 'starter'),
  effect('ribbon', 'ribbon-silver', 'Silver Ribbon', 'The ribbon from Nana’s sewing box.', 'starter', 'plain', ['#eef4ff', '#9fb7d9']),
  effect('globe', 'globe-classic', 'Clear Glass', 'Simple, round and well polished.', 'starter', 'clear', ['#dff1ff', '#ffffff']),

  // ---------------------------------------------------------------- hats
  wear('hat', 'hat-sun', 'Big Sun Hat', 'Shade for you and one friend.', 'shop'),
  wear('hat', 'hat-rain', 'Rain Hood', 'Yellow, because rain deserves a bit of sun.', 'shop'),
  wear('hat', 'hat-party', 'Party Hat', 'It is always somebody’s birthday.', 'shop'),
  wear('hat', 'hat-flower', 'Daisy Crown', 'Made in the grass, in no hurry.', 'shop'),
  wear('hat', 'hat-frog', 'Frog Hat', 'Two eyes on top see twice as much.', 'shop'),
  wear('hat', 'hat-paper-crown', 'Paper Crown', 'From a cracker, worn with dignity.', 'level', { unlockLevel: 6 }),
  wear('hat', 'hat-bobble', 'Endless Bobble Hat', 'Knitted from the end of the long scarf.', 'stage'),
  wear('hat', 'hat-acorn', 'Acorn Cap', 'Official headwear of the lawn.', 'stage'),
  wear('hat', 'hat-captain', 'Puddle Captain’s Hat', 'You may now give orders to ducks.', 'stage'),
  wear('hat', 'hat-chef', 'Tall Chef’s Hat', 'With flour on it, as it should be.', 'stage'),
  wear('hat', 'hat-ringmaster', 'Ringmaster’s Hat', 'Ladies, gentlemen and everybody else!', 'stage'),
  wear('hat', 'hat-sprout', 'Sprout Hat', 'Water it now and then.', 'event'),
  wear('hat', 'hat-space-helmet', 'Cardboard Space Helmet', 'Tested in the living room.', 'event'),
  wear('hat', 'hat-leaf-wreath', 'Harvest Wreath', 'Wheat, berries and one thank-you.', 'event'),
  wear('hat', 'hat-kind-mask', 'Kind Mask', 'Everybody still knows it is you.', 'event'),
  wear('hat', 'hat-supporter', 'Knitted Thank-You Hat', 'For friends who keep the project open.', 'shop', { rarity: 'epic' }),

  // ---------------------------------------------------------------- outfits
  wear('outfit', 'outfit-raincoat', 'Yellow Raincoat', 'Puddles? Yes, please.', 'shop'),
  wear('outfit', 'outfit-dungarees', 'Garden Dungarees', 'Twelve pockets, eleven with stones.', 'shop'),
  wear('outfit', 'outfit-star-pyjamas', 'Star Pyjamas', 'Dressed for the day, if the day is in bed.', 'shop'),
  wear('outfit', 'outfit-apron', 'Baker’s Apron', 'The stains are recipes.', 'shop'),
  wear('outfit', 'outfit-sailor', 'Sailor Shirt', 'For very small oceans.', 'shop'),
  wear('outfit', 'outfit-dragon', 'Dragon Onesie', 'With a tail that knocks over cups.', 'shop', { rarity: 'rare' }),
  wear('outfit', 'outfit-bee', 'Bumblebee Suit', 'Technically it should not be able to fly.', 'shop', { rarity: 'rare' }),
  wear('outfit', 'outfit-explorer', 'Explorer’s Jacket', 'For people who read maps upside down.', 'level', { unlockLevel: 15 }),
  wear('outfit', 'outfit-keeper', 'Keeper’s Coat', 'Nana wore one just like it.', 'level', { unlockLevel: 40, rarity: 'legendary' }),
  wear('outfit', 'outfit-snowsuit', 'Snowsuit', 'You cannot bend your arms, but you are warm.', 'stage'),
  wear('outfit', 'outfit-stargazer', 'Stargazer’s Robe', 'Smells of old books and night air.', 'stage'),
  wear('outfit', 'outfit-jumper', 'Matching Jumper', 'There is one in every size of the family.', 'event'),

  // ---------------------------------------------------------------- backpacks
  wear('pack', 'pack-leaf', 'Leaf Backpack', 'One big leaf, folded well.', 'shop'),
  wear('pack', 'pack-teddy', 'Teddy Backpack', 'It hugs you from behind.', 'shop'),
  wear('pack', 'pack-jamjar', 'Jam Jar Backpack', 'Strawberry. Do not run.', 'shop'),
  wear('pack', 'pack-cloud', 'Cloud Backpack', 'Weighs less than nothing.', 'shop'),
  wear('pack', 'pack-suitcase', 'Attic Suitcase', 'Stickers from places nobody can find.', 'stage'),
  wear('pack', 'pack-cooler', 'Ice Pop Cooler', 'Everybody walks next to you in August.', 'event'),
  wear('pack', 'pack-first-day', 'First-Day Satchel', 'Bigger than you. That is normal.', 'event'),

  // ---------------------------------------------------------------- lanterns
  wear('lantern', 'lantern-jar', 'Firefly Jar', 'The lid is open. They like it here.', 'shop'),
  wear('lantern', 'lantern-seashell', 'Seashell Lantern', 'Hold it to your ear, too.', 'shop'),
  wear('lantern', 'lantern-toast', 'Toaster Lantern', 'Glows. Then: ding!', 'shop'),
  wear('lantern', 'lantern-star', 'Star Lantern', 'Folded out of golden paper.', 'level', { unlockLevel: 25 }),
  wear('lantern', 'lantern-quilt', 'Quilt Lantern', 'Every patch glows in its own colour.', 'stage'),
  wear('lantern', 'lantern-dewdrop', 'Dewdrop Lantern', 'One morning, kept in glass.', 'stage'),
  wear('lantern', 'lantern-lighthouse', 'Boot Lighthouse', 'Ships and sleepyheads can see it from afar.', 'stage'),
  wear('lantern', 'lantern-jam', 'Jam Lantern', 'Makes everything look delicious.', 'stage'),
  wear('lantern', 'lantern-carousel', 'Carousel Lantern', 'The little horses really turn.', 'stage'),
  wear('lantern', 'lantern-radio', 'Radio Lantern', 'Plays quietly, one valley away.', 'stage'),
  wear('lantern', 'lantern-snowglobe', 'Snow Globe Lantern', 'Do shake it.', 'stage'),
  wear('lantern', 'lantern-moon', 'Moon Lantern', 'Borrowed. Please bring it back by morning.', 'stage'),
  wear('lantern', 'lantern-paper', 'Paper Lantern', 'With a wish written inside.', 'event'),
  wear('lantern', 'lantern-golden', 'Golden Lantern', 'For keepers with a pass. You keep it.', 'pass'),

  // ---------------------------------------------------------------- ribbons
  effect('ribbon', 'ribbon-mint', 'Mint Ribbon', 'Cool and tidy.', 'shop', 'plain', ['#d8fff0', '#5cc7a0']),
  effect('ribbon', 'ribbon-coral', 'Coral Ribbon', 'Warm like late afternoon.', 'shop', 'plain', ['#ffe4d6', '#ff7d5c']),
  effect('ribbon', 'ribbon-notes', 'Humming Ribbon', 'Leaves small notes behind.', 'shop', 'notes', ['#f3e4ff', '#8f66d6']),
  effect('ribbon', 'ribbon-gold', 'Golden Thread', 'You have been tying ribbons for a while.', 'level', 'gold', ['#fff3c4', '#e0a52e'], { unlockLevel: 3 }),
  effect('ribbon', 'ribbon-candlelight', 'Candlelight Ribbon', 'Flickers a little in the wind.', 'event', 'embers', ['#fff0c2', '#ff9d3c']),
  effect('ribbon', 'ribbon-hearts', 'Kindness Ribbon', 'Somebody will find it and smile.', 'event', 'hearts', ['#ffe1ea', '#f0628a']),
  effect('ribbon', 'ribbon-rainbow', 'Rainbow Ribbon', 'All of them, please.', 'shop', 'rainbow', ['#ff6b6b', '#ffd166', '#5ad1a0', '#5aa9ff', '#b07cff'], { rarity: 'epic' }),

  // ---------------------------------------------------------------- footprints
  effect('trail', 'trail-leaves', 'Leaf Steps', 'Crunch, crunch.', 'shop', 'leaves', ['#8fbf5a', '#d98f3e']),
  effect('trail', 'trail-bubbles', 'Bubble Steps', 'Pop goes the pavement.', 'shop', 'bubbles', ['#c9f0ff', '#7ec8f2']),
  effect('trail', 'trail-notes', 'Musical Steps', 'Every step is a different note.', 'shop', 'notes', ['#c4a0ff', '#ffb86b']),
  effect('trail', 'trail-stars', 'Star Steps', 'For keepers who have come a long way.', 'level', 'stars', ['#fff2b3', '#ffcb45'], { unlockLevel: 10 }),
  effect('trail', 'trail-rainbow', 'Rainbow Steps', 'It follows you, for once.', 'level', 'rainbow', ['#ff6b6b', '#ffd166', '#5ad1a0', '#5aa9ff', '#b07cff'], { unlockLevel: 35 }),
  effect('trail', 'trail-paint', 'Paint Steps', 'Wash your shoes later.', 'event', 'paint', ['#ff5d8f', '#ffcf3f', '#35c4b0', '#6c7bff']),
  effect('trail', 'trail-embers', 'Bonfire Steps', 'Warm, and gone in a moment.', 'event', 'embers', ['#ffd27a', '#ff7a3c']),

  // ---------------------------------------------------------------- globes
  effect('globe', 'globe-berry', 'Berry Glass', 'A faint taste of summer.', 'shop', 'tint', ['#ffd9e8', '#e0578f']),
  effect('globe', 'globe-autumn', 'Autumn Glass', 'Leaves drift by all year.', 'shop', 'leaves', ['#ffe8c7', '#d9803e']),
  effect('globe', 'globe-frosted', 'Frosted Glass', 'Somebody drew a face on it.', 'shop', 'frost', ['#eefaff', '#8fc4e8']),
  effect('globe', 'globe-aurora', 'Aurora Glass', 'Green light, very far north.', 'level', 'aurora', ['#7cf5c4', '#7a8cff'], { unlockLevel: 20 }),
  effect('globe', 'globe-starry', 'Starry Glass', 'For friends who keep the project open.', 'shop', 'stars', ['#2d3470', '#ffe9a8'], { rarity: 'epic' }),
];
