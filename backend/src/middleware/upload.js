import multer from 'multer';
import {config} from '../config.js';
export const imageUpload=multer({
  storage:multer.memoryStorage(),
  limits:{fileSize:config.maxImageBytes,files:config.maxImagesPerListing}
}).array('images');
