import { sendSuccess } from '../utils/apiResponse.js';
import {
  getBrands,
  getCategories,
  getInventory,
  getMachines,
  getModels,
  getProductDetails,
  getProducts,
} from '../services/product.service.js';

export async function listProductsController(req, res, next) {
  try {
    const result = await getProducts({
      search: req.query.search,
      partNumber: req.query.partNumber,
      machineType: req.query.category || req.query.machineType,
      brand: req.query.brand,
      model: req.query.model,
      category: req.query.subsystem,
      condition: req.query.condition,
      minPrice: req.query.minPrice,
      maxPrice: req.query.maxPrice,
      location: req.query.location,
      verifiedOnly: req.query.verifiedOnly === 'true' || req.query.verifiedOnly === '1',
      sort: req.query.sort,
      page: req.query.page,
      limit: req.query.limit,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Products retrieved cleanly from MySQL database.',
      data: result.items,
      meta: result.pagination,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getProductByIdController(req, res, next) {
  try {
    const product = await getProductDetails(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Product details retrieved.',
      data: product,
    });
  } catch (err) {
    return next(err);
  }
}

export async function listCategoriesController(_req, res, next) {
  try {
    const categories = await getCategories();
    return sendSuccess(res, { data: categories });
  } catch (err) {
    return next(err);
  }
}

export async function listMachinesController(_req, res, next) {
  try {
    const machines = await getMachines();
    return sendSuccess(res, { data: machines });
  } catch (err) {
    return next(err);
  }
}

export async function listBrandsController(req, res, next) {
  try {
    const brands = await getBrands({ machineType: req.query.machineType });
    return sendSuccess(res, { data: brands });
  } catch (err) {
    return next(err);
  }
}

export async function listModelsController(req, res, next) {
  try {
    const models = await getModels({
      brand: req.query.brand,
      machineType: req.query.machineType,
    });
    return sendSuccess(res, { data: models });
  } catch (err) {
    return next(err);
  }
}

export async function listInventoryController(req, res, next) {
  try {
    const inventory = await getInventory({
      location: req.query.location,
      inStockOnly: req.query.inStockOnly === 'true',
    });
    return sendSuccess(res, { data: inventory });
  } catch (err) {
    return next(err);
  }
}
