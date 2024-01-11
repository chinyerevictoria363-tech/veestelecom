import { validationResult } from "express-validator";
import { isValidObjectId } from "../Middlewares/Auth.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import ActivityModel from "../Models/ActivityModel.js";
import CategoryModel from "../Models/CategoryModel.js";
import DataPlanModel from "../Models/DataBundleModel.js";
import ProductModel from "../Models/ProductModel.js";
import { client } from "../Server.js";

export const addProduct = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { name } = req?.body;

		let errArr = [];

		let newName = name
			?.replace(/[^0-9a-zA-Z/\-_ \/]/g, "")
			?.replace(/[-_]/g, " ")
			?.toUpperCase()
			?.split(" ")
			?.join(" ");

		let findProductExist = await ProductModel.findOne({
			name: newName?.toLowerCase(),
		});

		if (findProductExist)
			errArr?.push({
				msg: "Product name exist",
				param: "name",
			});

		if (errArr?.length > 0) return ErrorResponse(res, 400, "", "", errArr);

		let newProduct = new ProductModel({
			name: newName?.toLowerCase(),
		});

		await newProduct?.save();

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `created product ${newName?.toUpperCase()}`,
			domain: req?.userDomain,
			reference: newProduct?._id,
			IdPath: "Product",
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Product ${newName?.toUpperCase()} added`,
			data: newProduct,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error.message,
		});
	}
};

export const getProduct = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let products = await ProductModel.find()
			.populate("subCategory")
			.select(req?.user?.isAdmin ? "" : "subCategory name slug");

			let main = {
				msg: `Products retrieved successfully`,
				data: products,
			};
			let success = client.set(
				`${req?.method}${req?.originalUrl}`,
				main,
				60 * 60
			);

			res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error.message,
		});
	}
};

export const deleteProduct = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { product } = req?.params;

		let errArr = [];

		let checkIdProduct = isValidObjectId(product);
		if (!checkIdProduct)
			errArr.push({
				msg: "Invalid product id",
				param: "product",
			});
		if (checkIdProduct) {
			var findProduct = await ProductModel.findById(product);

			if (!findProduct)
				errArr.push({
					msg: "Invalid product id",
					param: "product",
				});
		}

		if (errArr?.length > 0) return ErrorResponse(res, 400, "", "", errArr);

		let findCate = await CategoryModel.find({ product });

		for (let p = 0; p < findCate.length; p++) {
			await DataPlanModel.deleteMany({ category: findCate?.[p] });
		}
		await CategoryModel.deleteMany({ product });

		await ProductModel.findByIdAndDelete(product, { new: true });

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `deleted product ${findProduct?.name?.toUpperCase()}`,
			domain: req?.userDomain,
			reference: findProduct?._id,
			IdPath: "Product",
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `${findProduct?.name} deleted successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error.message,
		});
	}
};

export const editProduct = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { enabler } = req?.body,
			{ product } = req?.params;

		let errArr = [];

		let checkId = isValidObjectId(product);
		if (!checkId)
			errArr.push({
				msg: "Invalid product id",
				param: "id",
			});
		if (checkId) {
			var findId = await ProductModel.findById(product);

			if (!findId)
				errArr.push({
					msg: "Invalid product id",
					param: "id",
				});
		}

		if (enabler) {
			let enableArr = ["enable", "disable"];
			if (!enableArr?.includes(enabler))
				errArr.push({
					msg: "Invalid enabler option, kindly double check",
					param: "enabler",
					suggestions: enableArr,
				});
		}

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		await ProductModel.findByIdAndUpdate(
			product,
			{
				enabler: enabler ? enabler : findId?.enabler,
			},
			{ new: true }
		);

		let sendIt = await ProductModel.findById(product).populate("subCategory");

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `toggled product ${sendIt?.name?.toUpperCase()} status to ${enabler}d`,
			domain: req?.userDomain,
			reference: sendIt?._id,
			IdPath: "Product",
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Product ${sendIt?.name?.toUpperCase()} ${
				enabler ? `${enabler}d` : ""
			} updated successfully`,
			data: sendIt,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error.message,
		});
	}
};

export const toggleAllProduct = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { enabler } = req?.query;
		let errArr = [];

		if (enabler) {
			let enableArr = ["enable", "disable"];
			if (!enableArr?.includes(enabler))
				errArr.push({
					msg: "Invalid enabler option, kindly double check",
					param: "enabler",
					suggestions: enableArr,
				});
		}

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		await ProductModel.updateMany({}, { enabler }, { new: true });

		let products = await ProductModel.find()
			.populate("subCategory")
			.select(req?.user?.isAdmin ? "" : "subCategory name slug");

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `toggled all product status to ${enabler}d`,
			domain: req?.userDomain,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Products ${enabler}d successfully`,
			data: products,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error.message,
		});
	}
};
