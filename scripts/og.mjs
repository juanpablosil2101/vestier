import sharp from 'sharp'
await sharp('/tmp/d1.png').extract({ left: 0, top: 0, width: 1366, height: 717 }).resize(1200, 630).jpeg({ quality: 84 }).toFile('public/og.jpg')
