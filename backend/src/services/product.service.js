import { AppError } from '../utils/apiResponse.js';
import { findProductById, queryProducts } from '../models/product.model.js';
import {
  listBrands,
  listInventory,
  listMachineCategories,
  listModels,
  listProductCategories,
} from '../models/catalog.model.js';

export async function getProducts(filters) {
  return queryProducts(filters);
}

export async function getProductDetails(id) {
  const product = await findProductById(id);
  if (!product) {
    throw new AppError('Spare part listing not found.', 404, 'PRODUCT_NOT_FOUND');
  }
  return product;
}

export async function getCategories() {
  return listProductCategories();
}

export async function getMachines() {
  return listMachineCategories();
}

export async function getBrands(filters) {
  return listBrands(filters);
}

export async function getModels(filters) {
  return listModels(filters);
}

export async function getInventory(filters) {
  return listInventory(filters);
}
