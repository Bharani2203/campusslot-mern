const Booking = require('../models/Booking');
const SlotCapacity = require('../models/SlotCapacity');

const getResourceCapacity = (resourceType, resource) => Math.max(1, Number(
  resourceType === 'Lab' ? resource.capacity : resource.totalQuantity
) || 1);

const slotKey = ({ resourceId, date, slot }) => ({
  resourceId: resourceId?._id || resourceId,
  date,
  slot,
});

const syncSlotCapacity = async ({ resourceId, date, slot, capacity }) => {
  const key = slotKey({ resourceId, date, slot });
  let slotCapacity = await SlotCapacity.findOne(key);
  if (slotCapacity) {
    if (slotCapacity.capacity !== capacity) {
      slotCapacity = await SlotCapacity.findOneAndUpdate(
        key,
        { $set: { capacity } },
        { returnDocument: 'after', runValidators: true }
      );
    }
    return slotCapacity;
  }

  const bookedCount = await Booking.countDocuments({
    ...key,
    status: { $in: ['pending', 'approved'] },
  });
  try {
    return await SlotCapacity.findOneAndUpdate(
      key,
      { $setOnInsert: { capacity, bookedCount } },
      { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    // Concurrent first requests can race to create the same slot document.
    if (error.code !== 11000) throw error;
    return SlotCapacity.findOneAndUpdate(
      key,
      { $set: { capacity } },
      { returnDocument: 'after', runValidators: true }
    );
  }
};

const reserveSlot = async ({ resourceId, date, slot, capacity }) => {
  const key = slotKey({ resourceId, date, slot });
  await syncSlotCapacity({ ...key, capacity });
  return SlotCapacity.findOneAndUpdate(
    { ...key, bookedCount: { $lt: capacity } },
    { $inc: { bookedCount: 1 }, $set: { capacity } },
    { returnDocument: 'after', runValidators: true }
  );
};

const releaseSlot = async ({ resourceId, date, slot }) => SlotCapacity.updateOne(
  { ...slotKey({ resourceId, date, slot }), bookedCount: { $gt: 0 } },
  { $inc: { bookedCount: -1 } }
);

module.exports = { getResourceCapacity, syncSlotCapacity, reserveSlot, releaseSlot };
