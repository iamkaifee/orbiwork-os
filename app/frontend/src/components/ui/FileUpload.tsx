'use client'
import { useRef, useState } from 'react'
import { Paperclip, X, Loader2, FileText } from 'lucide-react'
import api from '@/lib/api'

interface Props {
  onUpload: (urls: string[]) => void
  existingUrls?: string[]
}

export function FileUpload({ onUpload, existingUrls = [] }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [urls, setUrls] = useState<string[]>(existingUrls)
  const [error, setError] = useState('')

  const handleFiles = async (files: FileList) => {
    if (!files.length) return
    setUploading(true)
    setError('')

    const formData = new FormData()
    Array.from(files).forEach((f) => formData.append('files', f))

    try {
      const res = await api.post('/upload/files', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const newUrls = res.data.data.urls
      const merged = [...urls, ...newUrls]
      setUrls(merged)
      onUpload(merged)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const removeUrl = (url: string) => {
    const filtered = urls.filter((u) => u !== url)
    setUrls(filtered)
    onUpload(filtered)
  }

  const filename = (url: string) => url.split('/').pop() || url

  return (
    <div className="space-y-2">
      <div
        onClick={() => inputRef.current?.click()}
        className="border-2 border-dashed border-border rounded-xl px-4 py-3 flex items-center gap-2 cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 dark:hover:bg-blue-950/20 transition-colors"
      >
        {uploading ? (
          <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
        ) : (
          <Paperclip className="w-4 h-4 text-muted-foreground" />
        )}
        <span className="text-sm text-muted-foreground">
          {uploading ? 'Uploading...' : 'Click to attach files (max 5, 10MB each)'}
        </span>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        accept=".jpg,.jpeg,.png,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip"
        onChange={(e) => e.target.files && handleFiles(e.target.files)}
      />

      {error && <p className="text-red-500 text-xs">{error}</p>}

      {urls.length > 0 && (
        <div className="space-y-1">
          {urls.map((url) => (
            <div key={url} className="flex items-center gap-2 bg-muted rounded-lg px-3 py-1.5">
              <FileText className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
              <a
                href={`${process.env.NEXT_PUBLIC_API_URL?.replace('/api/v1', '')}${url}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-600 hover:underline truncate flex-1"
              >
                {filename(url)}
              </a>
              <button onClick={() => removeUrl(url)} className="text-muted-foreground hover:text-red-500 transition-colors">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
