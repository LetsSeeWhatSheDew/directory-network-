-- Shangri-La Springfield is now Cloud 9 Springfield (Nov 29, 2026).
-- Matthew asked for the rename. Source: Cloud 9's own site
-- (cloud9dispensaries.shop/menu/cloud9-springfield) says "Shangri-La Springfield
-- is now Cloud9" at the same address and phone (3128 S Dirksen Pkwy, (217) 576-8848),
-- and shangrila-springfield.shop forwards there.
-- The slug stays 'shangri-la-springfield' so existing links, the deal reader and
-- lib/storeLogos.ts keep working. Name, website and the descriptions change.
-- The old description's 4.8-star and hours claims are dropped: not re-checked
-- under the new owner.

UPDATE master_listings
   SET name = 'Cloud 9 Springfield',
       website = 'https://www.cloud9dispensaries.shop/menu/cloud9-springfield',
       short_description = 'Cloud 9 Springfield (formerly Shangri-La) is a licensed adult-use cannabis dispensary on S Dirksen Pkwy in Springfield.',
       long_description = $desc$Cloud 9 Springfield is at 3128 S Dirksen Pkwy in Springfield. It used to be Shangri-La Springfield and is now part of Cloud 9, the same company behind Cloud 9 East Peoria: same building, same phone number. The dispensary serves adult-use customers age 21+. Inventory covers Illinois-licensed flower, pre-rolls, edibles, concentrates, vape carts, and accessories, with online ordering for in-store pickup on Cloud 9's own site. The S Dirksen Pkwy corridor is convenient to I-55, which makes it a straightforward stop for shoppers driving into Springfield from elsewhere in Central Illinois. Within Springfield, the other adult-use options are Ascend Downtown, Ascend Horizon Drive, High Profile, Maribis, and SHARE. Phone: (217) 576-8848.$desc$,
       updated_at = now()
 WHERE project_tag = 'green' AND slug = 'shangri-la-springfield';

-- Other Springfield listings name it in their "other options" sentence.
UPDATE master_listings
   SET long_description = replace(long_description, 'Shangri-La', 'Cloud 9'),
       updated_at = now()
 WHERE project_tag = 'green' AND city = 'Springfield'
   AND slug <> 'shangri-la-springfield'
   AND long_description LIKE '%Shangri-La%';
