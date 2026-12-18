const { FIXED_TIME_SLOTS } = require('./constants');

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const isValidDate = (date) => {
  if (!DATE_PATTERN.test(date || '')) return false;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
};

const updateMaintenance = (resource, body) => {
  const { status, maintenanceNote, date, slots, action } = body;
  let changed = false;

  if (status !== undefined) {
    if (!['available', 'maintenance'].includes(status)) {
      return { error: 'Status must be available or maintenance' };
    }
    resource.status = status;
    changed = true;
  }

  if (maintenanceNote !== undefined) {
    if (typeof maintenanceNote !== 'string') {
      return { error: 'maintenanceNote must be a string' };
    }
    resource.maintenanceNote = maintenanceNote.trim();
    changed = true;
  }

  if (date !== undefined || slots !== undefined || action !== undefined) {
    if (!isValidDate(date)) {
      return { error: 'date must be a valid YYYY-MM-DD date' };
    }
    if (!Array.isArray(slots) || slots.length === 0 || !slots.every((slot) => FIXED_TIME_SLOTS.includes(slot))) {
      return { error: 'slots must contain one or more valid time slots' };
    }
    if (!['add', 'remove'].includes(action)) {
      return { error: 'action must be add or remove' };
    }

    const blocks = resource.maintenanceBlocks || [];
    const block = blocks.find((entry) => entry.date === date);
    if (action === 'add') {
      if (block) {
        block.slots = [...new Set([...block.slots, ...slots])];
      } else {
        blocks.push({ date, slots: [...new Set(slots)] });
      }
    } else if (block) {
      block.slots = block.slots.filter((slot) => !slots.includes(slot));
      if (block.slots.length === 0) {
        resource.maintenanceBlocks = blocks.filter((entry) => entry.date !== date);
      }
    }
    changed = true;
  }

  if (!changed) {
    return { error: 'Provide a status, maintenanceNote, or date/slots/action change' };
  }

  return { resource };
};

const isUnderMaintenance = (resource, date, slot) => {
  if (resource.status === 'maintenance') return true;
  if (resource.maintenanceBlocks?.some((block) => block.date === date && block.slots.includes(slot))) {
    return true;
  }

  if (resource.maintenanceStart || resource.maintenanceEnd) {
    const day = new Date(`${date}T00:00:00.000Z`);
    const start = resource.maintenanceStart
      ? new Date(new Date(resource.maintenanceStart).toISOString().slice(0, 10) + 'T00:00:00.000Z')
      : null;
    const end = resource.maintenanceEnd
      ? new Date(new Date(resource.maintenanceEnd).toISOString().slice(0, 10) + 'T00:00:00.000Z')
      : null;
    if ((!start || day >= start) && (!end || day <= end)) return true;
  }

  return false;
};

module.exports = { updateMaintenance, isUnderMaintenance, DATE_PATTERN, isValidDate };
