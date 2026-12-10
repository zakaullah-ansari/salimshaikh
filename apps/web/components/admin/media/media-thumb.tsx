"use client"

import { useEffect, useState } from "react"
import { cn } from "@workspace/ui/lib/utils"
import { FileTextIcon, ImageOffIcon } from "lucide-react"

/**
 * Image / PDF preview tile with graceful fallback when a CDN host is not yet
 * reachable (e.g. placeholder R2_PUBLIC_URL) so cards never show broken icons.
 */
export function MediaThumb({
  url,
  mime,
  alt,
  className,
}: {
  url: string
  mime: string
  alt: string
  className?: string
}) {
  const isPdf = mime === "application/pdf"
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const failed = failedUrl === url

  useEffect(() => {
    if (failedUrl && failedUrl !== url) setFailedUrl(null)
  }, [url, failedUrl])

  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden bg-muted/50",
        className
      )}
    >
      {!isPdf && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element -- dynamic admin R2 URLs are already small originals; avoids next/image remotePatterns build coupling.
        <img
          src={url}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(url)}
          className="size-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center gap-1.5 p-3 text-center text-muted-foreground">
          {isPdf ? (
            <>
              <FileTextIcon className="size-7" aria-hidden="true" />
              <span className="text-[11px] font-semibold tracking-wide uppercase">
                PDF document
              </span>
            </>
          ) : (
            <>
              <ImageOffIcon className="size-6" aria-hidden="true" />
              <span className="text-[11px]">Preview unavailable</span>
            </>
          )}
        </div>
      )}
    </div>
  )
}
