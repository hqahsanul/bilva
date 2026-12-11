import { Schema, type SchemaDefinitionProperty } from "mongoose";
import { newId } from "../utils/id.js";

/** Public API id (`usr_…`, `brd_…`) — Mongo `_id` stays ObjectId. */
export const pubIdField = (prefix: string): SchemaDefinitionProperty<string> => ({
  type: String,
  required: true,
  unique: true,
  index: true,
  default: () => newId(prefix),
});

export const refField = (model: string, opts: { required?: boolean; index?: boolean; sparse?: boolean } = {}) => {
  const field: SchemaDefinitionProperty = {
    type: Schema.Types.ObjectId,
    ref: model,
  };
  if (opts.required) field.required = true;
  if (opts.index) field.index = true;
  if (opts.sparse) field.sparse = true;
  return field;
};

export const refArrayField = (model: string) => ({
  type: [{ type: Schema.Types.ObjectId, ref: model }],
  default: [],
});
