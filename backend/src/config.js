import path from 'node:path';
const production=process.env.NODE_ENV==='production';
if(production&&!process.env.JWT_SECRET)throw new Error('JWT_SECRET must be set in production');
export const config={
production,
forceHttps:process.env.FORCE_HTTPS==='true',
seedDemo:process.env.SEED_DEMO_DATA?process.env.SEED_DEMO_DATA==='true':!production,
staticDir:process.env.STATIC_DIR?path.resolve(process.env.STATIC_DIR):null,
port:Number(process.env.PORT)||5000,
dbPath:process.env.DB_PATH||'vendo.db',
jwtSecret:process.env.JWT_SECRET||'dev-secret',
corsOrigin:process.env.CORS_ORIGIN||'http://localhost:5173',
usdToEgp:Number(process.env.USD_TO_EGP)||50,
swapTolerance:0.05,
uploadDir:path.resolve(process.env.UPLOAD_DIR||'uploads'),
maxImageBytes:Number(process.env.MAX_IMAGE_BYTES)||2*1024*1024,
maxImagesPerListing:Number(process.env.MAX_IMAGES)||5
};
