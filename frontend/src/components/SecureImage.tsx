import React, { useEffect, useState } from 'react';
import { fetchAuthorizedBlobUrl, resolveBackendUrl } from '../lib/api';

interface SecureImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  fallbackText?: string;
}

export const SecureImage: React.FC<SecureImageProps> = ({
  src,
  alt = '',
  className = '',
  fallbackText,
  ...rest
}) => {
  const [resolvedSrc, setResolvedSrc] = useState<string>('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdBlob: string | null = null;
    setFailed(false);

    if (!src) {
      setResolvedSrc('');
      return;
    }

    const normalized = resolveBackendUrl(src);
    if (
      normalized.startsWith('/storage/') ||
      normalized.startsWith('/images/') ||
      normalized.startsWith('data:') ||
      normalized.startsWith('blob:') ||
      /^https?:\/\/(?:127\.0\.0\.1|localhost):8000\/storage\//.test(normalized)
    ) {
      setResolvedSrc(normalized);
      return;
    }

    fetchAuthorizedBlobUrl(src)
      .then((blobUrl) => {
        if (!active) {
          if (blobUrl.startsWith('blob:')) URL.revokeObjectURL(blobUrl);
          return;
        }
        createdBlob = blobUrl;
        setResolvedSrc(blobUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdBlob && createdBlob.startsWith('blob:')) {
        URL.revokeObjectURL(createdBlob);
      }
    };
  }, [src]);

  if (!src || failed || !resolvedSrc) {
    return (
      <div
        className={`flex items-center justify-center bg-[#F8F7F4] text-[#252525]/45 text-xs uppercase tracking-[0.2em] ${className}`}
      >
        {fallbackText || 'MYFIT AR'}
      </div>
    );
  }

  return <img src={resolvedSrc} alt={alt} className={className} {...rest} />;
};
