export type UserRole = 'ADMINISTRADOR' | 'GERENTE' | 'DEPENDIENTE';

export type AdminModule =
  | 'menu'
  | 'categories'
  | 'dailyOffers'
  | 'featuredProducts'
  | 'schedules'
  | 'siteSettings'
  | 'users'
  | 'devices'
  | 'updates'
  | 'files';

export type ModuleOperation = 'read' | 'create' | 'update' | 'delete';

export interface ModulePermission {
  read: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
}

export type PermissionsMap = Record<AdminModule, ModulePermission>;

const FULL_ACCESS: ModulePermission = {
  read: true,
  create: true,
  update: true,
  delete: true,
};

const NO_ACCESS: ModulePermission = {
  read: false,
  create: false,
  update: false,
  delete: false,
};

/**
 * Strict separation of responsibilities:
 * - ADMINISTRADOR: manages exclusively system governance (users, roles/permissions,
 *   devices, APK updates/releases). Zero commercial catalog/content access.
 * - GERENTE: manages exclusively commercial business & web content (menu, categories,
 *   daily offers, featured products, schedules, site settings, product photos).
 *   Zero user, device, or APK update access.
 * - DEPENDIENTE: receives zero default permissions; every module/operation must be
 *   explicitly authorized by the Administrator (never system modules).
 */
export function defaultPermissionsForRole(role: UserRole): PermissionsMap {
  if (role === 'ADMINISTRADOR') {
    return {
      menu: { ...NO_ACCESS },
      categories: { ...NO_ACCESS },
      dailyOffers: { ...NO_ACCESS },
      featuredProducts: { ...NO_ACCESS },
      schedules: { ...NO_ACCESS },
      siteSettings: { ...NO_ACCESS },
      users: { ...FULL_ACCESS },
      devices: { ...FULL_ACCESS },
      updates: { ...FULL_ACCESS },
      files: { ...NO_ACCESS },
    };
  }
  if (role === 'GERENTE') {
    return {
      menu: { ...FULL_ACCESS },
      categories: { ...FULL_ACCESS },
      dailyOffers: { ...FULL_ACCESS },
      featuredProducts: { ...FULL_ACCESS },
      schedules: { ...FULL_ACCESS },
      siteSettings: { ...FULL_ACCESS },
      users: { ...NO_ACCESS },
      devices: { ...NO_ACCESS },
      updates: { ...NO_ACCESS },
      files: { ...FULL_ACCESS },
    };
  }
  return {
    menu: { ...NO_ACCESS },
    categories: { ...NO_ACCESS },
    dailyOffers: { ...NO_ACCESS },
    featuredProducts: { ...NO_ACCESS },
    schedules: { ...NO_ACCESS },
    siteSettings: { ...NO_ACCESS },
    users: { ...NO_ACCESS },
    devices: { ...NO_ACCESS },
    updates: { ...NO_ACCESS },
    files: { ...NO_ACCESS },
  };
}

export function normalizePermissionsForRole(
  role: UserRole,
  requested?: PermissionsMap
): PermissionsMap {
  if (role === 'ADMINISTRADOR' || role === 'GERENTE') {
    return defaultPermissionsForRole(role);
  }
  const base = requested ?? defaultPermissionsForRole('DEPENDIENTE');
  const menuEnabled = Boolean(base.menu?.read || base.menu?.update);
  const dailyOfferEnabled = Boolean(base.dailyOffers?.read || base.dailyOffers?.update);
  const featuredEnabled = Boolean(base.featuredProducts?.read || base.featuredProducts?.update);

  return {
    menu: {
      read: menuEnabled,
      create: false,
      update: menuEnabled,
      delete: false,
    },
    categories: { ...NO_ACCESS },
    dailyOffers: {
      read: dailyOfferEnabled,
      create: false,
      update: dailyOfferEnabled,
      delete: false,
    },
    featuredProducts: {
      read: featuredEnabled,
      create: false,
      update: featuredEnabled,
      delete: false,
    },
    schedules: { ...NO_ACCESS },
    siteSettings: { ...NO_ACCESS },
    files: { ...NO_ACCESS },
    // DEPENDIENTE can never receive system governance privileges
    users: { ...NO_ACCESS },
    devices: { ...NO_ACCESS },
    updates: { ...NO_ACCESS },
  };
}

export function hasModulePermission(
  role: UserRole,
  permissions: PermissionsMap,
  module: AdminModule,
  operation: ModuleOperation
): boolean {
  if (role === 'ADMINISTRADOR') {
    return defaultPermissionsForRole('ADMINISTRADOR')[module][operation];
  }
  if (role === 'GERENTE') {
    return defaultPermissionsForRole('GERENTE')[module][operation];
  }
  if (module !== 'menu' && module !== 'dailyOffers' && module !== 'featuredProducts') {
    return false;
  }
  return Boolean(permissions[module]?.[operation]);
}
