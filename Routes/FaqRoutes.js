import { isValidObjectId } from "../Middlewares/Auth.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import FaqModel from "../Models/FaqModel.js";
import express from "express";
import { check, query, validationResult } from "express-validator";
import { UserAdminAuth, UserAuth } from "../Middlewares/Auth.js";

let router = express.Router();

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
		let { details, summary } = req?.body;

		var newFaq = new FaqModel({
			summary,
			details,
		});

		await newFaq?.save();

		res.json({ msg: "Faq added successfully", data: newFaq });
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

		let data = await FaqModel?.find();

		res.json({ msg: `Faq deleted successfully`, data });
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

		res.json({ msg: "Faq updated successfully", data: newUpdate });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

router
	.route("/")
	.get(getFaqs)
	.post(
		UserAuth,
		UserAdminAuth,
		[
			check("details", "Details required").notEmpty(),
			check("summary", "Summary is required").notEmpty(),
		],
		addFaqs
	)
	.put(
		UserAuth,
		UserAdminAuth,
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
		[query("id", "Valid id is required").isMongoId()],
		deleteFaqs
	);

export default router;
