import { validationResult } from "express-validator";
import { isValidObjectId } from "../Middlewares/Auth.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import ActivityModel from "../Models/ActivityModel.js";
import BillerModel from "../Models/BillerModel.js";
import CategoryModel from "../Models/CategoryModel.js";
import DataPlanModel from "../Models/DataBundleModel.js";
import DataPriceModel from "../Models/DataPriceModel.js";
import ProductModel from "../Models/ProductModel.js";
import ElectricityModel from "../Models/ElectricityModel.js";
import EducationPlanModel from "../Models/EducationPlanModel.js";
import EducationPinModel from "../Models/EducationPinModel.js";

export const addCategory = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { name, product, biller } = req?.body;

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

		if (biller) {
			let checkIdBiller = isValidObjectId(biller);
			if (!checkIdBiller)
				errArr.push({
					msg: "Invalid biller id",
					param: "biller",
				});
			if (checkIdBiller) {
				var findBiller = await BillerModel.findById(biller);

				if (!findBiller)
					errArr.push({
						msg: "Invalid biller id",
						param: "biller",
					});
			}
		}

		let newName = name
			?.trim()
			?.replace(/[^0-9a-zA-Z/\-_ \/]/g, "")
			?.replace(/[-_]/g, " ")
			?.toUpperCase()
			?.split(" ")
			?.join("_");

		let findCategoryExist = await CategoryModel.findOne({
			categoryId: newName,
		});

		if (findCategoryExist)
			errArr?.push({
				msg: "Category name exist",
				param: "name",
			});

		if (errArr?.length > 0) return ErrorResponse(res, 400, "", "", errArr);
		let newCat = {
			name: newName?.replace(/[_]/g, " "),
			product,
			categoryId: newName,
		};
		let newCategory = new CategoryModel(
			biller ? { ...newCat, biller, billerList: [biller] } : newCat
		);

		await ProductModel.findByIdAndUpdate(
			product,
			{ $push: { subCategory: newCategory?._id } },
			{ new: true }
		);

		await newCategory?.save();

		let findNew = await CategoryModel.findById(newCategory?._id).populate(
			"product biller billerList",
			"name"
		);

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `created category ${newCategory?.name}`,
			domain: req?.userDomain,
			reference: newCategory?._id,
			IdPath: "Category",
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Category ${newCategory?.name} added`,
			data: findNew,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error.message,
		});
	}
};

export const getCategory = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let category = await CategoryModel.find()
			.populate("product biller billerList", "name")
			.select(req?.user?.isAdmin ? "" : "name enabler slug categoryId");

		res.json({
			msg: `Categories retrieved successfully`,
			data: category,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error.message,
		});
	}
};

export const switchBillerCategory = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { category, biller } = req?.body;

		let errArr = [];

		let checkIdCategory = isValidObjectId(category);
		if (!checkIdCategory)
			errArr.push({
				msg: "Invalid category id",
				param: "category",
			});
		if (checkIdCategory) {
			var findCategory = await CategoryModel.findById(category).populate(
				"product biller"
			);

			if (!findCategory)
				errArr.push({
					msg: "Invalid category id",
					param: "category",
				});
		}

		let checkIdBiller = isValidObjectId(biller);
		if (!checkIdBiller)
			errArr.push({
				msg: "Invalid biller id",
				param: "biller",
			});
		if (checkIdBiller) {
			var findBiller = await BillerModel.findById(biller);

			if (!findBiller)
				errArr.push({
					msg: "Invalid biller id",
					param: "biller",
				});
		}

		let findInBiller = findCategory?.billerList?.find(
			item => item?.toString() === biller
		);

		if (!findInBiller)
			errArr.push({
				msg: "Biller not found in the billerList for the requested category",
				param: "biller",
			});

		if (findCategory?.biller?._id?.toString() === biller)
			errArr.push({
				msg: "Category biller is the same as the switched biller",
				param: "biller",
			});

		if (errArr?.length > 0) return ErrorResponse(res, 400, "", "", errArr);

		let dataInvolved = [];

		if (findCategory?.product?.name?.includes("data")) {
			dataInvolved = await DataPlanModel.find({ category });

			for (let d = 0; d < dataInvolved.length; d++) {
				let dataBiller = await dataInvolved?.[d]?.billerList?.find(
					item => item?.biller?.toString() === biller
				);

				if (dataBiller) {
					let priceDetail = await DataPriceModel.findById(dataBiller?.price);

					await DataPlanModel.findByIdAndUpdate(
						dataInvolved?.[d]?._id,
						{
							available: true,
							biller,
							price: priceDetail?.price,
							topuserPrice: priceDetail?.topuserPrice,
							resellerPrice: priceDetail?.resellerPrice,
							standalonePrice: priceDetail?.standalonePrice,
							providerPlanId: priceDetail?.providerPlanId,
							providerNetworkId: priceDetail?.providerNetworkId,
							provider_price: priceDetail?.provider_price,
						},
						{ new: true }
					);
				}
			}

			dataInvolved = await DataPlanModel.find({ category });

			for (let d = 0; d < dataInvolved.length; d++) {
				await DataPlanModel.findByIdAndUpdate(
					dataInvolved?.[d]?._id,
					{
						available:
							biller === dataInvolved?.[d]?.biller?.toString() ? true : false,
					},
					{ new: true }
				);
			}
		}

		await CategoryModel.findByIdAndUpdate(
			category,
			{
				biller,
			},
			{ new: true }
		);

		let sendCategory = await CategoryModel.findById(category).populate(
			"product biller billerList",
			"name"
		);

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `switched category ${sendCategory?.name} biller from ${findCategory?.biller?.name} to ${sendCategory?.biller?.name}`,
			domain: req?.userDomain,
			reference: sendCategory?._id,
			IdPath: "Category",
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `${findCategory?.name} biller switched to ${findBiller?.name} successfully`,
			data: sendCategory,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error.message,
		});
	}
};

export const deleteCategory = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { category } = req?.params;

		let errArr = [];

		let checkIdCategory = isValidObjectId(category);
		if (!checkIdCategory)
			errArr.push({
				msg: "Invalid category id",
				param: "category",
			});
		if (checkIdCategory) {
			var findCategory = await CategoryModel.findById(category).populate(
				"product"
			);

			if (!findCategory)
				errArr.push({
					msg: "Invalid category id",
					param: "category",
				});
		}

		if (errArr?.length > 0) return ErrorResponse(res, 400, "", "", errArr);

		if (findCategory?.product?.name?.includes("data")) {
			await DataPlanModel.deleteMany({ category });
		}
		if (findCategory?.product?.name?.includes("electricity")) {
			await ElectricityModel.deleteMany({ category });
		}
		if (findCategory?.product?.name?.includes("education")) {
			let findAll = await EducationPlanModel.find({ category });
			for (let e = 0; e < findAll.length; e++) {
				await EducationPinModel.deleteMany({ type: findAll?.[e]?._id });
			}
			await EducationPlanModel.deleteMany({ category });
		}

		await CategoryModel.findByIdAndDelete(category, { new: true });

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `deleted category ${findCategory?.name}`,
			domain: req?.userDomain,
			reference: findCategory?._id,
			IdPath: "Category",
			data: findCategory,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `${findCategory?.name} deleted successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error.message,
		});
	}
};

export const editCategory = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { enabler, name } = req?.body,
			{ category } = req?.params;

		let errArr = [];

		let checkId = isValidObjectId(category);
		if (!checkId)
			errArr.push({
				msg: "Invalid category id",
				param: "id",
			});
		if (checkId) {
			var findId = await CategoryModel.findById(category);

			if (!findId)
				errArr.push({
					msg: "Invalid category id",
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

		let newName = name
			?.trim()
			?.replace(/[^0-9a-zA-Z/\-_ \/]/g, "")
			?.replace(/[-_]/g, " ")
			?.toUpperCase()
			?.split(" ")
			?.join("_");

		let findCategoryExist = await CategoryModel.findOne({
			categoryId: newName,
		});

		if (findCategoryExist && findCategoryExist?._id?.toString() !== category)
			errArr?.push({
				msg: "Category name exist",
				param: "name",
			});

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		await CategoryModel.findByIdAndUpdate(
			category,
			{
				enabler: enabler ? enabler : findId?.enabler,
				name: name ? newName?.replace(/[_]/g, " ") : findId?.name,
				categoryId: name ? newName : findId?.categoryId,
			},
			{ new: true }
		);

		let sendIt = await CategoryModel.findById(category).populate(
			"product biller billerList",
			"name"
		);

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `edited category ${sendIt?.name}`,
			domain: req?.userDomain,
			reference: sendIt?._id,
			IdPath: "Category",
			data: findId,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Category ${sendIt?.name?.toUpperCase()} ${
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

export const editBillerListCategory = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { biller } = req?.body,
			{ category } = req?.params;

		let errArr = [];

		let checkId = isValidObjectId(category);
		if (!checkId)
			errArr.push({
				msg: "Invalid category id",
				param: "category",
			});
		if (checkId) {
			var findId = await CategoryModel.findById(category);

			if (!findId)
				errArr.push({
					msg: "Invalid category id",
					param: "category",
				});
		}
		let checkIdBill = isValidObjectId(biller);
		if (!checkIdBill)
			errArr.push({
				msg: "Invalid biller id",
				param: "biller",
			});
		if (checkIdBill) {
			var findIdBill = await BillerModel.findById(biller);

			if (!findIdBill)
				errArr.push({
					msg: "Invalid biller id",
					param: "biller",
				});

			if (findIdBill && findId) {
				let findee = findId?.billerList?.find(
					item => item?.toString() === biller
				);

				if (findee)
					errArr.push({
						msg: "Biller part of biller list",
						param: "biller",
					});
			}
		}

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		await CategoryModel.findByIdAndUpdate(
			category,
			{
				$push: { billerList: biller },
			},
			{ new: true }
		);

		let sendIt = await CategoryModel.findById(category).populate(
			"product biller billerList",
			"name"
		);

		res.json({
			msg: `Category ${sendIt?.name?.toUpperCase()} biller list updated successfully`,
			data: sendIt,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error.message,
		});
	}
};

export const toggleAllCategory = async (req, res) => {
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

		await CategoryModel.updateMany({}, { enabler }, { new: true });

		let category = await CategoryModel.find()
			.populate("product biller billerList", "name")
			.select(req?.user?.isAdmin ? "" : "name slug");

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `toggled all category status to ${enabler}d`,
			domain: req?.userDomain,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Categories ${enabler}d successfully`,
			data: category,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error.message,
		});
	}
};
