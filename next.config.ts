import type { NextConfig } from "next";

// PAGES_BASE_PATH는 GitHub Pages 배포(.github/workflows/pages.yml)에서만 들어온다.
// 그때는 서버가 없는 정적 파일로 내보내므로 API 라우트(route.ts)를 빌드에서 뺀다.
const pagesBasePath = process.env.PAGES_BASE_PATH;
const isStaticExport = pagesBasePath !== undefined;

const nextConfig: NextConfig = {
  // 하위 경로에 놓이면 홈 주소가 /eternal_love/여야 한다. 끝의 /가 없으면 설치한 앱의
  // 범위를 벗어나고, 화면을 옮길 때 읽는 데이터 파일도 찾지 못한다.
  trailingSlash: true,
  images: { unoptimized: true },
  env: {
    NEXT_PUBLIC_BASE_PATH: pagesBasePath ?? "",
    NEXT_PUBLIC_HAS_SERVER: isStaticExport ? "" : "1",
  },
  ...(isStaticExport && {
    output: "export",
    basePath: pagesBasePath,
    // 하나만 적으면 Next.js 15가 점(.) 없이 붙여 파일을 찾지 못하므로 둘을 적는다.
    pageExtensions: ["tsx", "jsx"],
  }),
};

export default nextConfig;
