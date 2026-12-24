export const scrollElementIntoView = (element: HTMLElement | null) => {
  if (!element) return;
  
  element.scrollIntoView({
    behavior: "smooth",
    block: "nearest",
    inline: "nearest"
  })
}
