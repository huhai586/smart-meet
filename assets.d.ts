// Plasmo turns an imported image into its URL. The paths carry an alias (~images/…), so its own types miss them.
declare module '*.png' {
  const url: string;
  export default url;
}
declare module '*.svg' {
  const url: string;
  export default url;
}
