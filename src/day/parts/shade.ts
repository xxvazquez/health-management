/** How strong the colour of a box is, from 1 to 5: the most is the darkest. Something that was always the same is as dark as it gets. */
export const shadeOf = (value: number, low: number, high: number) => (high > low ? 1 + Math.round((4 * (Math.min(high, Math.max(low, value)) - low)) / (high - low)) : 5);

/** The class of a box for that. Without a number it keeps the colour of its area. */
export const shadeClass = (shade: number | undefined) => (shade ? `shade-${shade}` : "");
