export const scrollElementIntoView = (element: HTMLDivElement) => {
  if (!element) return;
  
  element.scrollIntoView({
    behavior: "smooth",
    block: "nearest",
    inline: "nearest"
  })
}
