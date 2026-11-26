export const openUrlInNewTab = (url: string) => {
  if (url.trim() === '') {
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
};
