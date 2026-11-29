import type { ImgHTMLAttributes } from "react";
import { useState } from "react";

const IconSVG = (props: ImgHTMLAttributes<HTMLImageElement>) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return null;
  }

  return (
    // eslint-disable-next-line react/no-unknown-property
    <img src="/icon.svg" alt="" onError={() => setFailed(true)} {...props} />
  );
};

export default IconSVG;
