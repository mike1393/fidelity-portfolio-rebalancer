'use client'

import { useCallback, useState } from 'react'

interface CsvUploadProps {
  onFileLoaded: (csvText: string) => void
  error?: string | null
}

export default function CsvUpload({ onFileLoaded, error }: CsvUploadProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [fileName, setFileName] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)

  const handleFile = useCallback((file: File) => {
    if (!file.name.endsWith('.csv')) {
      setFileError('Please upload a .csv file')
      setFileName(null)
      return
    }
    setFileError(null)
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      onFileLoaded(text)
    }
    reader.readAsText(file)
  }, [onFileLoaded])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [handleFile])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback(() => {
    setIsDragging(false)
  }, [])

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
  }, [handleFile])

  return (
    <div>
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
          isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'
        }`}
      >
        <input
          type="file"
          accept=".csv"
          onChange={handleInputChange}
          className="hidden"
          id="csv-upload"
        />
        <label htmlFor="csv-upload" className="cursor-pointer">
          {fileName ? (
            <p className="text-sm text-gray-600">Loaded: <span className="font-medium">{fileName}</span></p>
          ) : (
            <>
              <p className="text-gray-500 mb-1">Drag and drop your Fidelity positions CSV here</p>
              <p className="text-sm text-gray-400">or click to browse</p>
            </>
          )}
        </label>
      </div>
      {(error || fileError) && <p className="mt-2 text-sm text-red-600">{error || fileError}</p>}
    </div>
  )
}
