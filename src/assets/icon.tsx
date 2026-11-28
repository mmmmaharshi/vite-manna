import type { ImgHTMLAttributes } from "react";

const IconSVG = (props: ImgHTMLAttributes<HTMLImageElement>) => (
  // eslint-disable-next-line react/no-unknown-property
  <img src="/icon.svg" alt="" {...props} />
);

export default IconSVG;
