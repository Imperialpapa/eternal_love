const MAX_SIDE = 1280;
const JPEG_QUALITY = 0.8;

/**
 * 고른 사진을 화면에 맞는 크기의 JPEG로 줄인다.
 * 휴대폰 원본은 장당 수 MB라 그대로 저장하면 저장 공간이 금방 찬다.
 * 다시 그리는 과정에서 사진에 담긴 촬영 위치 정보도 빠진다.
 */
export async function readPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();

    const scale = Math.min(
      1,
      MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight)
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("캔버스를 사용할 수 없습니다.");
    // 투명한 PNG가 검은 배경으로 바뀌지 않도록 흰색을 먼저 깐다.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 여러 장을 차례로 줄인다. 열 수 없는 사진은 건너뛰고 개수를 알려 준다. */
export async function readPhotos(
  files: File[]
): Promise<{ photos: string[]; failed: number }> {
  const photos: string[] = [];
  let failed = 0;
  for (const file of files) {
    try {
      photos.push(await readPhoto(file));
    } catch {
      failed += 1;
    }
  }
  return { photos, failed };
}
