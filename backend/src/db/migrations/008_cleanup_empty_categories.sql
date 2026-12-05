DELETE FROM categories
WHERE name='Health & Beauty'
AND NOT EXISTS(SELECT 1 FROM listings WHERE listings.category_id=categories.id);
