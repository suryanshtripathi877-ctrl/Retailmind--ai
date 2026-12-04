require('dotenv').config();
const m = require('mongoose');
const B = require('./models/Business');
const P = require('./models/Product');
m.connect(process.env.MONGO_URI).then(async () => {
  const b = await B.findOne({ name: 'Demo Supermarket' });
  const top = await P.aggregate([
    { $match: { business: b._id } },
    { $group: { _id: '$name', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 15 }
  ]);
  console.log('Top product names:');
  console.log(JSON.stringify(top, null, 2));
  const want = ['Milk 1L', 'Whole Wheat Bread', 'Cola 1.5L', 'Potato Chips', 'Eggs (Tray of 12)'];
  for (const w of want) {
    const n = await P.countDocuments({ business: b._id, name: new RegExp('^' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i') });
    console.log('Match for "' + w + '":', n);
  }
  process.exit(0);
}).catch(e => { console.error('ERROR:', e.message); process.exit(1); });
