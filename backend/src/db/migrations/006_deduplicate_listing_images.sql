DELETE FROM listing_images
WHERE id NOT IN (
  SELECT MIN(id) FROM listing_images GROUP BY listing_id,url
);
