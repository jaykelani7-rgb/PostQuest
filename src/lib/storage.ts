import path from 'node:path'

export const dataDir = path.resolve(process.env.POSTQUEST_DATA_DIR || 'data')
export const cardArtDir = path.join(dataDir, 'card-art')
export const mediaDir = path.join(dataDir, 'media')
