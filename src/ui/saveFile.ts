import './back'

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

/** Asks the person where to put the file. Resolves to false if they back out. */
export function saveFile(name: string, type: string, bytes: Uint8Array): Promise<boolean> {
  const host = window.AndroidHost
  if (host) {
    return new Promise((resolve) => {
      window.smartAssignmentsSaved = resolve
      host.saveFile(name, type, toBase64(bytes))
    })
  }
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return Promise.resolve(true)
}
