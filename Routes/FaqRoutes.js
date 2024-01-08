import { isValidObjectId } from "../Middlewares/Auth.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import FaqModel from "../Models/FaqModel.js";
import express from "express";
import { check, query, validationResult } from "express-validator";
import { UserAdminAuth, UserAuth } from "../Middlewares/Auth.js";
import PermissionModel from "../Models/PermissionModel.js";
import { getCachedProductGeneral } from "../Controllers/TransactionController.js";
import { client } from "../Server.js";

let router = express.Router(),
	typeArr = ["faq", "terms", "privacy"];

export const FaqPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "faqdetails",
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

export const addFaqs = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { details, summary, type } = req?.body;

		var newFaq = new FaqModel({
			summary,
			details,
		});

		if (type && typeArr?.includes(type?.toLowerCase()))
			newFaq.type = type?.toLowerCase();

		await newFaq?.save();

		let main = {
			msg: `${
				type && typeArr?.includes(type?.toLowerCase()) ? type : "Faq"
			} added successfully`,
			data: newFaq,
		};

		res.json(main);
	} catch (error) {
		if (newFaq) {
			await FaqModel.findByIdAndDelete(newFaq?._id);
		}
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const deleteFaqs = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { id } = req?.query;

		let checkId = isValidObjectId(id);

		if (!checkId) return ErrorResponse(res, 400, "Invalid update id", "id");

		let findId = await FaqModel.findById(id);

		if (!findId) return ErrorResponse(res, 404, "Faq data not found", "id");

		await FaqModel?.findByIdAndDelete(id, { new: true });

		res.json({
			msg: `${findId?.summary} deleted successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getFaqs = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { type } = req?.query,
			find = {};

		if (type) {
			if (!typeArr?.includes(type?.toLowerCase()))
				return ErrorResponse(res, 400, "", "", [
					{
						msg: "Invalid type",
						param: "type",
						suggesstions: typeArr,
					},
				]);
			find = { ...find, type: type?.toLowerCase() };
		} else {
			find = { ...find, type: "faq" };
		}

		let data = await FaqModel?.find(find);

		let main = {
			msg: `${type || "faq"} retrieved successfully`,
			data,
		};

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
};

export const updateFaqs = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { summary, details } = req?.body,
			{ id } = req?.query;

		let checkId = isValidObjectId(id);

		if (!checkId) return ErrorResponse(res, 400, "Invalid update id", "id");

		let findId = await FaqModel.findById(id);

		if (!findId) return ErrorResponse(res, 404, "Updated data not found", "id");

		await FaqModel?.findByIdAndUpdate(
			id,
			{
				summary: summary ? summary : findId?.summary,
				details: details ? details : findId?.details,
			},
			{ new: true }
		);

		let newUpdate = await FaqModel.findById(id);

		res.json({
			msg: `${newUpdate?.type} updated successfully`,
			data: newUpdate,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

router
	.route("/")
	.get(getCachedProductGeneral, getFaqs)
	.post(
		UserAuth,
		UserAdminAuth,
		FaqPermission,
		[
			check("details", "Details required").notEmpty(),
			check("summary", "Summary is required").notEmpty(),
		],
		addFaqs
	)
	.put(
		UserAuth,
		UserAdminAuth,
		FaqPermission,
		[
			query("id", "Valid id is required").isMongoId(),
			check("details", "Details required").notEmpty(),
			check("summary", "Summary is required").notEmpty(),
		],
		updateFaqs
	)
	.delete(
		UserAuth,
		UserAdminAuth,
		FaqPermission,
		[query("id", "Valid id is required").isMongoId()],
		deleteFaqs
	);

export default router;
