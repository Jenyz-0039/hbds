// The numbered files correspond to the twenty photos in D:/桌面/照片/, sorted by filename.
export const photos = Array.from({ length: 20 }, (_, index) => ({
  id: index + 1,
  src: `${import.meta.env.BASE_URL}fireworks/photos/photo-${String(index + 1).padStart(2, '0')}.jpg`,
  alt: `照片 ${String(index + 1).padStart(2, '0')}`,
}));
