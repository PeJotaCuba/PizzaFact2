import { ConvexError, v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { requireModulePermission } from './lib/auth';
import {
  formatMinutes12h,
  normalizeOptionalString,
  parseTime24ToMinutes,
  requireNonEmptyString,
  requirePositiveInteger,
  requireSortOrder,
  validateSlug,
} from './lib/validators';

function generateTimeSlots(
  openMinutes: number,
  closeMinutes: number,
  intervalMinutes: number
): string[] {
  const slots: string[] = [];
  for (let m = openMinutes; m <= closeMinutes; m += intervalMinutes) {
    slots.push(formatMinutes12h(m));
  }
  return slots;
}

export const listSchedules = query({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    includeInactive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const includeInactive = args.includeInactive ?? false;
    if (args.sessionToken !== undefined || includeInactive) {
      await requireModulePermission(ctx, {
        sessionToken: args.sessionToken,
        installationId: args.installationId,
        module: 'schedules',
        operation: 'read',
      });
    }
    const rows = await ctx.db
      .query('schedules')
      .withIndex('by_sort_order')
      .order('asc')
      .collect();

    if (includeInactive) {
      return rows;
    }
    return rows.filter((row) => row.isActive);
  },
});

export const getScheduleByKey = query({
  args: {
    key: v.string(),
  },
  handler: async (ctx, args) => {
    const key = args.key.trim().toLowerCase();
    return await ctx.db
      .query('schedules')
      .withIndex('by_key', (q) => q.eq('key', key))
      .unique();
  },
});

export const getDeliveryTimeSlots = query({
  args: {},
  handler: async (ctx) => {
    const delivery = await ctx.db
      .query('schedules')
      .withIndex('by_key', (q) => q.eq('key', 'delivery'))
      .unique();

    if (!delivery || !delivery.isActive) {
      return {
        isActive: false,
        openTimeDisplay: '',
        closeTimeDisplay: '',
        allowAsapOption: false,
        asapLabel: undefined,
        quickPresets: [] as string[],
        slots: [] as string[],
      };
    }

    const interval = delivery.slotIntervalMinutes ?? 15;
    const slots = generateTimeSlots(delivery.openMinutes, delivery.closeMinutes, interval);

    return {
      isActive: delivery.isActive,
      openTimeDisplay: delivery.openTimeDisplay,
      closeTimeDisplay: delivery.closeTimeDisplay,
      allowAsapOption: delivery.allowAsapOption ?? false,
      asapLabel: delivery.asapLabel,
      quickPresets: delivery.quickPresets ?? [],
      slots,
      advisoryText: delivery.advisoryText,
    };
  },
});

export const upsertSchedule = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    key: v.string(),
    title: v.string(),
    openTime24: v.string(),
    closeTime24: v.string(),
    openTimeDisplay: v.optional(v.string()),
    closeTimeDisplay: v.optional(v.string()),
    slotIntervalMinutes: v.optional(v.number()),
    allowAsapOption: v.optional(v.boolean()),
    asapLabel: v.optional(v.string()),
    quickPresets: v.optional(v.array(v.string())),
    advisoryText: v.optional(v.string()),
    daysNote: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
    sortOrder: v.number(),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'schedules',
      operation: 'update',
    });

    const key = validateSlug(args.key, 'key');
    const title = requireNonEmptyString(args.title, 'title', 120);
    const openMinutes = parseTime24ToMinutes(args.openTime24, 'openTime24');
    const closeMinutes = parseTime24ToMinutes(args.closeTime24, 'closeTime24');

    if (closeMinutes <= openMinutes) {
      throw new ConvexError({
        code: 'INVALID_ARGUMENT',
        message: 'La hora de cierre debe ser posterior a la hora de apertura.',
      });
    }

    const openTime24 = args.openTime24.trim();
    const closeTime24 = args.closeTime24.trim();
    const openTimeDisplay =
      args.openTimeDisplay !== undefined
        ? requireNonEmptyString(args.openTimeDisplay, 'openTimeDisplay', 30)
        : formatMinutes12h(openMinutes);
    const closeTimeDisplay =
      args.closeTimeDisplay !== undefined
        ? requireNonEmptyString(args.closeTimeDisplay, 'closeTimeDisplay', 30)
        : formatMinutes12h(closeMinutes);

    const slotIntervalMinutes =
      args.slotIntervalMinutes !== undefined
        ? requirePositiveInteger(args.slotIntervalMinutes, 'slotIntervalMinutes')
        : undefined;

    if (slotIntervalMinutes !== undefined && slotIntervalMinutes > 120) {
      throw new ConvexError({
        code: 'INVALID_ARGUMENT',
        message: 'El intervalo entre franjas horarias no puede superar 120 minutos.',
      });
    }

    const asapLabel = normalizeOptionalString(args.asapLabel, 'asapLabel', 60);
    const advisoryText = normalizeOptionalString(args.advisoryText, 'advisoryText', 300);
    const daysNote = normalizeOptionalString(args.daysNote, 'daysNote', 160);
    const sortOrder = requireSortOrder(args.sortOrder, 'sortOrder');

    const quickPresets =
      args.quickPresets !== undefined
        ? args.quickPresets
            .map((preset) => preset.trim())
            .filter((preset) => preset.length > 0)
        : undefined;

    const existing = await ctx.db
      .query('schedules')
      .withIndex('by_key', (q) => q.eq('key', key))
      .unique();

    const payload = {
      key,
      title,
      openTime24,
      closeTime24,
      openTimeDisplay,
      closeTimeDisplay,
      openMinutes,
      closeMinutes,
      slotIntervalMinutes,
      allowAsapOption: args.allowAsapOption,
      asapLabel,
      quickPresets,
      advisoryText,
      daysNote,
      isActive: args.isActive ?? true,
      sortOrder,
      updatedAt: Date.now(),
    };

    if (existing) {
      await ctx.db.patch(existing._id, payload);
      return await ctx.db.get(existing._id);
    }

    const insertedId = await ctx.db.insert('schedules', payload);
    return await ctx.db.get(insertedId);
  },
});

export const toggleScheduleActive = mutation({
  args: {
    sessionToken: v.optional(v.string()),
    installationId: v.optional(v.string()),
    scheduleId: v.id('schedules'),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireModulePermission(ctx, {
      sessionToken: args.sessionToken,
      installationId: args.installationId,
      module: 'schedules',
      operation: 'update',
    });

    const existing = await ctx.db.get(args.scheduleId);
    if (!existing) {
      throw new ConvexError({
        code: 'NOT_FOUND',
        message: 'No se encontró el horario solicitado.',
      });
    }

    await ctx.db.patch(existing._id, {
      isActive: args.isActive,
      updatedAt: Date.now(),
    });

    return await ctx.db.get(existing._id);
  },
});
