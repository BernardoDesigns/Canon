/** A JSON file as text. Storybook can't take the import attribute that TypeScript asks of a plain JSON import. */
declare module "*.json?raw" {
  const text: string;
  export default text;
}
