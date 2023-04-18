import {
	ErrorResponse,
	getUniquePasscode,
} from "../Middlewares/ClassExports.cjs";
import ApikeyModel from "../Models/ApikeyModel.js";

export const fetchApikey = async (req, res) => {
	try {
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service not available for api channel",
				"auth"
			);
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);
		let keys = await ApikeyModel.findOne({ user: req?.user?._id }).select(
			"live_key test_key"
		);

		if (!keys)
			return ErrorResponse(
				res,
				404,
				"You have not generated any api key yet",
				"key"
			);

		res.json({ msg: "Api key retrieved successfully", data: keys });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const generateApikey = async (req, res) => {
	try {
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service not available for api channel",
				"auth"
			);
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);
		let keys = await ApikeyModel.findOne({ user: req?.user?._id }).select(
			"live_key test_key"
		);

		if (keys) await ApikeyModel.findByIdAndDelete(keys?._id);

		do {
			var test_key = `sk_test_${getUniquePasscode(24, "a")}`;

			var checkToken = await ApikeyModel.findOne({ test_key });
		} while (checkToken);

		do {
			var live_key = `sk_live_${getUniquePasscode(24, "a")}`;

			var checkTokenLive = await ApikeyModel.findOne({ live_key });
		} while (checkTokenLive);

		let newKey = new ApikeyModel({
			user: req?.user?._id,
			test_key,
			live_key,
		});

		await newKey?.save();

		var genkeys = await ApikeyModel.findOne({ user: req?.user?._id }).select(
			"live_key test_key"
		);

		res.json({
			msg: "Api key generated successfully",
			data: genkeys,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const upgradeUserApikey = async (req, res) => {
	try {
		if (req?.userAuth === "api")
			return ErrorResponse(
				res,
				400,
				"This service not available for api channel",
				"auth"
			);
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);
		let keys = await ApikeyModel.findOne({ user: req?.user?._id }).select(
			"-user -privilege"
		);

		if (!keys)
			return ErrorResponse(
				res,
				404,
				"User have not generated any api key yet",
				"key"
			);

		await ApikeyModel.findByIdAndUpdate(
			keys?._id,
			{
				privilege: "reseller",
			},
			{ new: true }
		);

		res.json({
			msg: "Api key upgraded successfully",
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};
