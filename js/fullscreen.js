export const isFullscreen = (doc = document) => Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);

export const canFullscreen = (doc = document) => Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);

export function toggleFullscreen(doc = document) {
  const root = doc.documentElement;
  const request = isFullscreen(doc)
    ? (doc.exitFullscreen ?? doc.webkitExitFullscreen).call(doc)
    : (root.requestFullscreen ?? root.webkitRequestFullscreen).call(root);
  request?.catch(() => {});
}
