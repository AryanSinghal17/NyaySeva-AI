import { useEffect, useRef } from 'react';

export default function PhotoPreview({ file, onError }) {
  const image = useRef(null);

  useEffect(() => {
    const source = URL.createObjectURL(file);
    image.current.src = source;
    return () => URL.revokeObjectURL(source);
  }, [file]);

  return <img ref={image} alt={file.name} onError={onError} />;
}
