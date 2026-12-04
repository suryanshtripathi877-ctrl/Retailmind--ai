require('dotenv').config();
const m = require('mongoose');
const B = require('./models/Business');
const S = require('./models/Sale');
m.connect(process.env.MONGO_URI).then(async () => {
  const b = await B.findOne({ name: 'Demo Supermarket' });
  const r = await S.aggregate([
    { $match: { business: b._id } },
    { $group: { _id: null, count: { $sum: 1 }, oldest: { $min: '$date' }, newest: { $max: '$date' } } }
  ]);
  console.log(JSON.stringify(r, null, 2));
  const now = new Date();
  const from = new Date(now.getTime() - 30 * 86400000);
  console.log('Dashboard window:', from.toISOString(), 'to', now.toISOString());
  console.log('Sales in last 30 days:', await S.countDocuments({ business: b._id, date: { $gte: from, $lte: now } }));
  process.exit(0);
}).catch(e => { console.error('ERROR:', e.message); process.exit(1); });
