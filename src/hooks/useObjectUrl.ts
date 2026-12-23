import { useEffect, useMemo } from "react";

/**
 * Makes a temporary address for a file the person picked, so the page can show it before it is
 * uploaded. The address is freed when the file changes or the component goes away.
 */
export function useObjectUrl(file: File | null): string | null {
  const objectUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  return objectUrl;
}
