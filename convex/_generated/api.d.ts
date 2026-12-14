/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as categories from "../categories.js";
import type * as dailyOffers from "../dailyOffers.js";
import type * as data_initialData from "../data/initialData.js";
import type * as featuredProducts from "../featuredProducts.js";
import type * as landing from "../landing.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_validators from "../lib/validators.js";
import type * as menu from "../menu.js";
import type * as schedules from "../schedules.js";
import type * as seed from "../seed.js";
import type * as siteSettings from "../siteSettings.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  categories: typeof categories;
  dailyOffers: typeof dailyOffers;
  "data/initialData": typeof data_initialData;
  featuredProducts: typeof featuredProducts;
  landing: typeof landing;
  "lib/auth": typeof lib_auth;
  "lib/validators": typeof lib_validators;
  menu: typeof menu;
  schedules: typeof schedules;
  seed: typeof seed;
  siteSettings: typeof siteSettings;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
