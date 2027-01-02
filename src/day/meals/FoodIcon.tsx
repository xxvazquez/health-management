import type { MealName } from "../../../supabase/functions/_shared/meals";
import { Drawing } from "../parts/Drawing";
import { draw } from "../parts/pictures";
import { FOODS } from "./foodPictures";

/** What an ingredient shows, by the words in its name. The first that fits counts, so what says more stands first. */
const ABOUT: [RegExp, keyof typeof FOODS][] = [
  [/(peanut|almond|nut|seed) ?(butter|paste)|tahini/, "nut"],
  [/(oat|almond|soy|rice|coconut).?(milk|drink)|\bmilk|kefir|cream/, "milk-carton"],
  [/yogh?urt|skyr|quark/, "yogurt"],
  [/chees|feta|mozzarella|parmesan|halloumi|gouda|cheddar|ricotta|mascarpone/, "cheese"],
  [/\beggs?\b/, "eggs"],
  [/chocolate|cacao|cocoa/, "chocolate"],
  [/honey|syrup|\bjam\b/, "honey-01"],
  [/cookie|biscuit|cake/, "cookie"],
  [/croissant|pastry/, "croissant"],
  [/oil\b|olive|herb|basil|parsley|dill|mint|coriander|thyme|oregano|rosemary|spice/, "organic-food"],
  [/avocado/, "avocado"],
  [/banana|plantain/, "banana"],
  [/water ?melon|melon/, "watermelon"],
  [/grape(?!fruit)|raisin/, "grapes"],
  [/berr|cherr|currant/, "cherry"],
  [/lemon|lime|grapefruit/, "citrus"],
  [/orange|mandarin|tangerine|clementine/, "orange"],
  [/broccoli|cauliflower/, "broccoli"],
  [/carrot|parsnip/, "carrot"],
  [/mushroom|shiitake/, "mushroom"],
  [/pumpkin|squash/, "pumpkin"],
  [/pepper|paprika|chilli|chili|jalape/, "pepper"],
  [/corn\b|maize|polenta/, "corn"],
  [/bread|toast|roll\b|bagel|pita|wrap|tortilla/, "bread-01"],
  [/pasta|noodle|spaghetti|macaroni|ramen|udon|soba/, "noodles"],
  [/\brice\b|couscous|bulgur|quinoa/, "rice-bowl-01"],
  [/\boats?\b|granola|muesli|flour|wheat|rye|barley|buckwheat|millet|grain|cereal/, "wheat"],
  [/bean|lentil|chickpea|hummus|houmous|tofu|tempeh|edamame|\bpeas?\b|legume|pulse/, "bean"],
  [/almond|walnut|cashew|hazelnut|pecan|pistachio|peanut|\bnuts?\b|seed/, "nut"],
  [/fish|salmon|tuna|\bcod\b|trout|herring|mackerel|sardine/, "fish-food"],
  [/coffee|\btea\b/, "coffee-01"],
  [/water|juice|drink|lemonade/, "glass-water"],
  [/soup|broth/, "soup"],
  [/spinach|salad|lettuce|kale|rocket|arugula|cabbage|chard|leaf|leaves|vegetable|\bveg\b/, "leafy-green"],
  [/apple|pear|fruit/, "apple"],
  [/dairy/, "milk-carton"],
  [/\bsweets?\b/, "honey-01"],
];
const pictureOf = (words: string) => ABOUT.find(([about]) => about.test(words.toLowerCase()))?.[1];

const Food = ({ of, size }: { of: keyof typeof FOODS; size: number }) => (
  <Drawing size={size} side={24}>
    {draw(FOODS[of])}
  </Drawing>
);

/** What an ingredient looks like, or else its group, or a fork and a spoon when neither says anything that can be shown. */
export const FoodIcon = ({ name, group = "", size = 20 }: { name: string; group?: string; size?: number }) => <Food of={pictureOf(name) ?? pictureOf(group) ?? "spoon-and-fork"} size={size} />;

const MEAL = { Breakfast: "egg-fried", Lunch: "sandwich", Dinner: "soup", Snack: "apple" } as const satisfies Record<MealName, keyof typeof FOODS>;
export const MealIcon = ({ meal, size = 24 }: { meal: MealName; size?: number }) => <Food of={MEAL[meal]} size={size} />;
