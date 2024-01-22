import express from "express";
import { check, param, query, validationResult } from "express-validator";
import { dataValidationControl } from "../Controllers/UserController.js";
import {
	isValidObjectId,
	UserActive,
	UserAdminAuth,
	UserAuth,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import ContentModel from "../Models/ContentModel.js";
import SliderModel from "../Models/SliderModel.js";
import PermissionModel from "../Models/PermissionModel.js";
import { getCachedProductGeneral } from "../Controllers/TransactionController.js";
import { client } from "../Server.js";

const router = express.Router();

export const SliderPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "sliderdetails",
			});
			if (!findOne)
				return ErrorResponse(res, 400, "Permission denied", "permission");
		}
		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

router
	.route("/")
	.get(UserAuth, getCachedProductGeneral, async (req, res) => {
		try {
			let sliders = await SliderModel.find(
				req?.user?.isAdmin ? {} : { enabler: "enable" }
			);

			let main = { msg: "Sliders retrieved successfully", data: sliders };

			let success = client.set(
				`${req?.method}${req?.originalUrl}`,
				main,
				60 * 20
			);

			res.json(main);
		} catch (error) {
			console.log(error.message);
			return res.status(500).json({
				error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
			});
		}
	})
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		SliderPermission,
		[
			check("title", "Title required").notEmpty(),
			check("image", "Image required").isObject(),
			check("image.url", "Image URL is required").isURL(),
			check("image.id", "Image id is required").notEmpty(),
		],
		async (req, res) => {
			try {
				let { title, description, image, linkURL } = req.body;

				var finalData = [],
					savedData = [],
					errArr = [];

				await dataValidationControl(
					res,
					[image],
					finalData,
					savedData,
					errArr,
					"image"
				);

				if (errArr.length > 0)
					return ErrorResponse(res, 400, null, null, errArr);

				var newSet = new SliderModel({
					title,
					description,
					image: savedData?.[0],
					linkURL,
				});
				await newSet.save();

				for (let f = 0; f < savedData.length; f++) {
					try {
						await ContentModel.findByIdAndUpdate(
							savedData[f],
							{
								reference: newSet?._id,
								user: req?.user?._id,
							},
							{ new: true }
						);
					} catch (error) {
						console.log({ error: error.message });
						return ErrorResponse(res, 400, error.message);
					}
				}

				res.json({
					msg: `Slider ${title} added`,
					data: newSet,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
				});
			}
		}
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		SliderPermission,
		[query("enabler", "Enabler option required").notEmpty()],
		async (req, res) => {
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

				if (errArr?.length > 0)
					return ErrorResponse(res, 400, null, null, errArr);

				await SliderModel.updateMany({}, { enabler }, { new: true });

				let sliders = await SliderModel.find();

				res.json({
					msg: `Sliders ${enabler}d successfully`,
					data: sliders,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					msg: error.message,
				});
			}
		}
	);

router
	?.route("/:slider")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		SliderPermission,
		[
			param("slider", "Slider id is required").isMongoId(),
			check("title", "Title required").notEmpty(),
			check("image", "Image required").isObject(),
			check("image.url", "Image URL is required").isURL(),
			check("image.id", "Image id is required").notEmpty(),
		],
		async (req, res) => {
			try {
				let { title, description, image, enabler, linkURL } = req.body,
					{ slider } = req?.params;

				var finalData = [],
					savedData = [],
					errArr = [];

				let checkId = isValidObjectId(slider);

				if (!checkId)
					errArr?.push({
						msg: "Invalid slider id",
						param: "slider",
					});
				if (checkId) {
					var findSlider = await SliderModel.findById(slider);

					if (!findSlider)
						errArr.push({ msg: "Slider not found", param: "slider" });
				}

				if (!image?._id) {
					await dataValidationControl(
						res,
						[image],
						finalData,
						savedData,
						errArr,
						"image"
					);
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

				if (errArr.length > 0)
					return ErrorResponse(res, 400, null, null, errArr);

				await SliderModel.findByIdAndUpdate(
					slider,
					{
						title: title || findSlider?.title,
						linkURL: linkURL || findSlider?.linkURL,
						description: description || findSlider?.description,
						image: !image?._id ? savedData?.[0] : image?._id,
						enabler: enabler || findSlider?.enabler,
					},
					{ new: true }
				);

				if (!image?._id) {
					for (let f = 0; f < savedData.length; f++) {
						try {
							await ContentModel.findByIdAndUpdate(
								savedData[f],
								{
									reference: findSlider?._id,
									user: req?.user?._id,
								},
								{ new: true }
							);
							await ContentModel.findByIdAndDelete(findSlider?.image, {
								new: true,
							});
						} catch (error) {
							console.log({ error: error.message });
							return ErrorResponse(res, 400, error.message);
						}
					}
				}

				let newSet = await SliderModel.findById(slider);

				res.json({
					msg: `Slider ${title} updated successfully`,
					data: newSet,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
				});
			}
		}
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		SliderPermission,
		[param("slider", "Slider id is required").isMongoId()],
		async (req, res) => {
			try {
				let { slider } = req?.params;

				var errArr = [];

				let checkId = isValidObjectId(slider);

				if (!checkId)
					errArr?.push({
						msg: "Invalid slider id",
						param: "slider",
					});
				if (checkId) {
					var findSlider = await SliderModel.findById(slider);

					if (!findSlider)
						errArr.push({ msg: "Slider not found", param: "slider" });
				}

				if (errArr.length > 0)
					return ErrorResponse(res, 400, null, null, errArr);

				await ContentModel.deleteMany({ reference: slider }, { new: true });

				await SliderModel.findByIdAndDelete(slider, { new: true });

				res.json({
					msg: `Slider ${findSlider?.title} deleted successfully`,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
				});
			}
		}
	);

export default router;
