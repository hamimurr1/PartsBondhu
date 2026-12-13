import { Router } from 'express';
import {
  getProductByIdController,
  listBrandsController,
  listCategoriesController,
  listInventoryController,
  listMachinesController,
  listModelsController,
  listProductsController,
} from '../controllers/product.controller.js';

const router = Router();

router.get('/products', listProductsController);
router.get('/products/:id', getProductByIdController);
router.get('/categories', listCategoriesController);
router.get('/machines', listMachinesController);
router.get('/brands', listBrandsController);
router.get('/models', listModelsController);
router.get('/inventory', listInventoryController);

export default router;
