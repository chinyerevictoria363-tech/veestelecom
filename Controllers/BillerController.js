import axios from "axios";
import { validationResult } from "express-validator";
import { isValidObjectId } from "../Middlewares/Auth.js";
import {
	ErrorResponse,
	numberWithCommas,
} from "../Middlewares/ClassExports.cjs";
import ActivityModel from "../Models/ActivityModel.js";
import BillerFundingModel from "../Models/BillerFundingModel.js";
import BillerModel from "../Models/BillerModel.js";
import DataPlanModel from "../Models/DataBundleModel.js";
import moment from "moment";
import { client } from "../Server.js";
import EnvAlt from "../Models/EnvAlt.js";

export const getRingoDataPlans = async (req, res) => {
	try {
		let networkArr = ["airtel", "glo", "mtn", "9mobile"],
			returnedData = [];
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "ringo", $options: "i" },
		});

		for (let n = 0; n < networkArr.length; n++) {
			try {
				var resp = await axios.post(
					"https://www.api.ringo.ng/api/agent/p2",
					{
						serviceCode: "DTA",
						network: networkArr?.[n],
					},
					{
						headers: {
							email: `${
								tokenBiller?.email
									? tokenBiller?.email
									: process.env.RINGO_EMAIL
							}`,
							password: `${
								tokenBiller?.password
									? tokenBiller?.password
									: process.env.RINGO_PASSWORD
							}`,
						},
					}
				);
				var data = resp?.data?.data ? resp?.data?.data : resp?.data,
					newData = [];
				for (let s = 0; s < data?.length; s++) {
					newData?.push({
						...data?.[s],
						networkId: data?.[s]?.network,
						planId: data?.[s]?.product_id,
					});
				}
				returnedData = [...returnedData, ...newData];
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}
		}
		try {
			var resp = await axios.post(
				"https://www.api.ringo.ng/api/agent/p2",
				{
					serviceCode: "GLVAL",
					type: "GLO",
				},
				{
					headers: {
						email: `${
							tokenBiller?.email ? tokenBiller?.email : process.env.RINGO_EMAIL
						}`,
						password: `${
							tokenBiller?.password
								? tokenBiller?.password
								: process.env.RINGO_PASSWORD
						}`,
					},
				}
			);
			var data = resp?.data?.data ? resp?.data?.data : resp?.data,
				newData = [];
			console.log({ data }, "new-ringo");
			for (let s = 0; s < data?.length; s++) {
				newData?.push({
					...data?.[s],
					networkId: "GLO",
					network: "GLO",
					ringoGLPAY: "true",
					allowance: data?.[s]?.value?.split(" ")?.[0],
					validity: data?.[s]?.value
						?.split(" ")
						?.slice(1, 3)
						?.join(" ")
						?.trim(),
					category: "GLO CG",
				});
			}
			returnedData = [...returnedData, ...newData];
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		let main = {
			msg: "Ringo data retrieved successfully",
			length: returnedData?.length,
			data: returnedData,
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getOgdamsDataPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "ogdams", $options: "i" },
		});
		try {
			var resp = await axios.get(
					"https://simhosting.ogdams.ng/api/v2/get/data/plans",
					{
						headers: {
							Authorization: `Bearer ${
								tokenBiller?.apiKey
									? tokenBiller?.apiKey
									: process.env.OGDAMS_KEY
							}`,
						},
					}
				),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedData = [];

			if (data?.["1"]) {
				data?.["1"]?.forEach(item =>
					returnedData?.push({
						...item,
						networkId: 1,
						network: "MTN",
					})
				);
			}
			if (data?.["2"]) {
				data?.["2"]?.forEach(item =>
					returnedData?.push({
						...item,
						networkId: 2,
						network: "AIRTEL",
					})
				);
			}
			if (data?.["3"]) {
				data?.["3"]?.forEach(item =>
					returnedData?.push({
						...item,
						networkId: 3,
						network: "GLO",
					})
				);
			}
			if (data?.["4"]) {
				data?.["4"]?.forEach(item =>
					returnedData?.push({
						...item,
						networkId: 4,
						network: "9MOBILE",
					})
				);
			}
			if (data?.["5"]) {
				data?.["5"]?.forEach(item =>
					returnedData?.push({
						...item,
						networkId: 5,
					})
				);
			}
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		let main = {
			msg: "Ogdams data retrieved successfully",
			length: returnedData?.length,
			data: returnedData,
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getSMEPlugPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "smeplug", $options: "i" },
		});
		try {
			var resp = await axios.get("https://smeplug.ng/api/v1/data/plans", {
					headers: {
						Authorization: `Bearer ${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.SMEPLUG_KEY
						}`,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedData = [];

			if (data?.["1"]) {
				data?.["1"]?.forEach(item =>
					returnedData?.push({
						...item,
						networkId: 1,
						planId: item?.id,
						network: "MTN",
					})
				);
			}
			if (data?.["2"]) {
				data?.["2"]?.forEach(item =>
					returnedData?.push({
						...item,
						networkId: 2,
						planId: item?.id,
						network: "AIRTEL",
					})
				);
			}
			if (data?.["3"]) {
				data?.["3"]?.forEach(item =>
					returnedData?.push({
						...item,
						networkId: 3,
						planId: item?.id,
						network: "9MOBILE",
					})
				);
			}
			if (data?.["4"]) {
				data?.["4"]?.forEach(item =>
					returnedData?.push({
						...item,
						networkId: 4,
						planId: item?.id,
						network: "GLO",
					})
				);
			}
			if (data?.["5"]) {
				data?.["5"]?.forEach(item =>
					returnedData?.push({
						...item,
						networkId: 5,
						planId: item?.id,
						network: "",
					})
				);
			}
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		let main = {
			msg: "SME-PLUG data retrieved successfully",
			length: returnedData?.length,
			data: returnedData,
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getUzoBestPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "uzobest", $options: "i" },
		});
		try {
			var resp = await axios.get("https://uzobestgsm.ng/api/v1/dataplans", {
					headers: {
						Authorization: tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.UZOBEST_KEY,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedData = [];

			data?.forEach(item =>
				returnedData?.push({
					...item,
					networkId:
						item?.network === "9MOBILE"
							? 3
							: item?.network === "GLO"
							? 4
							: item?.network === "AIRTEL"
							? 2
							: 1,
				})
			);
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		try {
			var resp2 = await axios.get(
					"https://uzobestgsm.ng/api/v1/getcable_plans",
					{
						headers: {
							Authorization: tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.UZOBEST_KEY,
						},
					}
				),
				data = resp2?.data?.data || resp2?.data,
				returnedCables = [];

			data?.forEach(item =>
				returnedCables?.push({
					...item,
					cablenameId: 2,
					code: item?.cable_id,
					price: item?.amount,
					name: item?.plan,
				})
			);
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		let main = {
			msg: "Uzobest data retrieved successfully",
			length: returnedData?.length,
			data: returnedData,
			main: data,
			cables: returnedCables,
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getVtpassDataPlans = async (req, res) => {
	try {
		let networkArr = [
				"airtel",
				"glo",
				"mtn",
				"9mobile",
				"spectranet",
				"smile-direct",
			],
			returnedData = [];
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "vtpass", $options: "i" },
		});

		for (let n = 0; n < networkArr.length; n++) {
			try {
				let url =
					process.env?.MY_ENV === "production"
						? `https://${
								["spectranet", "smile-direct"]?.includes(networkArr?.[n])
									? "api-service."
									: ""
						  }vtpass.com/api/service-variations?serviceID=${
								networkArr?.[n] === "9mobile" ? "etisalat" : networkArr?.[n]
						  }${
								["spectranet", "smile-direct"]?.includes(networkArr?.[n])
									? ""
									: "-data"
						  }`
						: `https://sandbox.vtpass.com/api/service-variations?serviceID=${
								networkArr?.[n] === "9mobile" ? "etisalat" : networkArr?.[n]
						  }${
								["spectranet", "smile-direct"]?.includes(networkArr?.[n])
									? ""
									: "-data"
						  }`;
				var resp = await axios.get(url, {
					headers: {
						"api-key": `${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.VTPASS_KEY || process.env.TEMP_VTPASS_KEY
						}`,
						"public-key": `${
							tokenBiller?.thirdApiKey
								? tokenBiller?.thirdApiKey
								: process.env.VTPASS_PUBLIC_KEY ||
								  process.env.TEMP_VTPASS_PUBLIC_KEY
						}`,
					},
				});
				var data = resp?.data?.content?.varations
						? resp?.data?.content?.varations
						: resp?.data,
					newData = [];
				data = data?.filter(it => it?.variation_code !== "airtime");
				// console.log({ data }, networkArr?.[n], "vtpass", { net: networkArr });
				for (let s = 0; s < data?.length; s++) {
					newData?.push({
						...data?.[s],
						networkId: networkArr?.[n],
						planId: data?.[s]?.variation_code,
						network: networkArr?.[n]?.toUpperCase(),
					});
				}
				returnedData = [...returnedData, ...newData];
			} catch (error) {
				console.log(
					error.message,
					{
						error: error?.response?.data,
					},
					"data side"
				);
				if (!req?.header("InApp"))
					return res.status(400).json({
						msg:
							error?.response?.data?.content?.errors ||
							error?.response?.data?.message ||
							error.message,
					});
			}
		}

		let cablesArr = ["dstv", "gotv", "startimes", "showmax"],
			returnedCables = {};

		for (let n = 0; n < cablesArr.length; n++) {
			try {
				let url =
					process.env?.MY_ENV === "production"
						? `https://vtpass.com/api/service-variations?serviceID=${cablesArr?.[n]}`
						: `https://sandbox.vtpass.com/api/service-variations?serviceID=${cablesArr?.[n]}`;
				var resp = await axios.get(url, {
					headers: {
						"api-key": `${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.VTPASS_KEY || process.env.TEMP_VTPASS_KEY
						}`,
						"public-key": `${
							tokenBiller?.thirdApiKey
								? tokenBiller?.thirdApiKey
								: process.env.VTPASS_PUBLIC_KEY
						}`,
					},
				});
				var data = resp?.data?.content?.varations
						? resp?.data?.content?.varations
						: resp?.data,
					newData = [];

				for (let s = 0; s < data?.length; s++) {
					newData?.push({
						...data?.[s],
						code: data?.[s]?.variation_code,
						price: data?.[s]?.variation_amount,
						cable: cablesArr?.[n]?.toUpperCase(),
					});
				}
				returnedCables = {
					...returnedCables,
					[cablesArr?.[n]]: newData,
				};
			} catch (error) {
				console.log(
					error.message,
					{
						error: error?.response?.data,
					},
					"cables side"
				);
				if (!req?.header("InApp"))
					return res.status(400).json({
						msg:
							error?.response?.data?.content?.errors ||
							error?.response?.data?.message ||
							error.message,
					});
			}
		}

		let main = {
			msg: "Vtpass data retrieved successfully",
			data: { data: returnedData, cables: returnedCables },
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getVtpassBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "vtpass", $options: "i" },
		});

		try {
			let url =
				process.env?.MY_ENV === "production"
					? `https://vtpass.com/api/balance`
					: `https://sandbox.vtpass.com/api/balance`;
			console.log({
				url,
				"api-key": `${
					tokenBiller?.apiKey ? tokenBiller?.apiKey : process.env.VTPASS_KEY
				}`,
				"public-key": `${
					tokenBiller?.thirdApiKey
						? tokenBiller?.thirdApiKey
						: process.env.VTPASS_PUBLIC_KEY
				}`,
				tokenBiller,
			});

			var resp = await axios.get(url, {
				headers: {
					"api-key": `${
						tokenBiller?.apiKey ? tokenBiller?.apiKey : process.env.VTPASS_KEY
					}`,
					"public-key": `${
						tokenBiller?.thirdApiKey
							? tokenBiller?.thirdApiKey
							: process.env.VTPASS_PUBLIC_KEY
					}`,
				},
			});
		} catch (error) {
			console.log(error.message, { data: error?.response?.data });
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Vtpass balance retrieved successfully",
			data: resp?.data?.contents || resp?.data?.content || resp?.data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getChosenPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "chosen", $options: "i" },
		});
		try {
			var resp = await axios.get("https://thechosendata.com/api/user", {
					headers: {
						Authorization: `Token ${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.CHOOSENDATA_KEY
						}`,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedData = {},
				returnedExam = [],
				returnedCables = {},
				dataPLan = data?.Dataplans,
				cablePLan = data?.Cableplan,
				examPLan = data?.Exam;

			// Exam Sorting
			if (examPLan?.WAEC) {
				returnedExam?.push({
					name: "WAEC",
					amount: examPLan?.WAEC?.amount,
				});
			}
			if (examPLan?.NECO) {
				returnedExam?.push({
					name: "NECO",
					amount: examPLan?.NECO?.amount,
				});
			}
			if (examPLan?.JAMB) {
				returnedExam?.push({
					name: "JAMB",
					amount: examPLan?.JAMB?.amount,
				});
			}

			// Cables sorting
			if (cablePLan?.GOTVPLAN) {
				returnedCables = {
					...returnedCables,
					gotv: [
						...cablePLan?.GOTVPLAN?.map(item => {
							return {
								...item,
								cablenameId: 1,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}
			if (cablePLan?.DSTVPLAN) {
				returnedCables = {
					...returnedCables,
					dstv: [
						...cablePLan?.DSTVPLAN?.map(item => {
							return {
								...item,
								cablenameId: 2,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}
			if (cablePLan?.STARTIMEPLAN) {
				returnedCables = {
					...returnedCables,
					startimes: [
						...cablePLan?.STARTIMEPLAN?.map(item => {
							return {
								...item,
								cablenameId: 3,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedData = {
					...returnedData,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedData = {
					...returnedData,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedData = {
					...returnedData,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedData = {
					...returnedData,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			returnedData = {
				...returnedData,
				all: [
					...returnedData?.mtn,
					...returnedData?.glo,
					...returnedData?.airtel,
					...returnedData?.["9mobile"],
				],
			};
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		let main = {
			msg: "Choosen data retrieved successfully",
			data: { data: returnedData, exam: returnedExam, cables: returnedCables },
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getRPIPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "rpi", $options: "i" },
		});
		try {
			var resp = await axios.get("https://www.rpidatang.com/api/user/", {
					headers: {
						Authorization: `Token ${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.RPIDATA_KEY
						}`,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedData = {},
				returnedExam = [],
				returnedCables = {},
				dataPLan = data?.Dataplans,
				cablePLan = data?.Cableplan,
				examPLan = data?.Exam;

			// Exam Sorting
			if (examPLan?.WAEC) {
				returnedExam?.push({
					name: "WAEC",
					amount: examPLan?.WAEC?.amount,
				});
			}
			if (examPLan?.NECO) {
				returnedExam?.push({
					name: "NECO",
					amount: examPLan?.NECO?.amount,
				});
			}
			if (examPLan?.JAMB) {
				returnedExam?.push({
					name: "JAMB",
					amount: examPLan?.JAMB?.amount,
				});
			}

			// Cables sorting
			if (cablePLan?.GOTVPLAN) {
				returnedCables = {
					...returnedCables,
					gotv: [
						...cablePLan?.GOTVPLAN?.map(item => {
							return {
								...item,
								cablenameId: 1,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}
			if (cablePLan?.DSTVPLAN) {
				returnedCables = {
					...returnedCables,
					dstv: [
						...cablePLan?.DSTVPLAN?.map(item => {
							return {
								...item,
								cablenameId: 2,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}
			if (cablePLan?.STARTIMEPLAN) {
				returnedCables = {
					...returnedCables,
					startime: [
						...cablePLan?.STARTIMEPLAN?.map(item => {
							return {
								...item,
								cablenameId: 3,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedData = {
					...returnedData,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedData = {
					...returnedData,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedData = {
					...returnedData,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedData = {
					...returnedData,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			returnedData = {
				...returnedData,
				all: [
					...returnedData?.mtn,
					...returnedData?.glo,
					...returnedData?.airtel,
					...returnedData?.["9mobile"],
				],
			};
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		let main = {
			msg: "RPi data retrieved successfully",
			data: { data: returnedData, exam: returnedExam, cables: returnedCables },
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const addBiller = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { name, apiKey, email, password, secondApiKey, thirdApiKey } =
			req?.body;

		let billerArr = [
				"ringo",
				"smeplug",
				"chosen",
				"ogdams",
				"rpi",
				"mcd",
				"uzobest",
				"honourworld",
				"husmo",
				"datastation",
				"vtpass",
				"teetop",
				"datamesolution",
				"moavoxpay",
				"kemtech",
				"clubkonnect",
				"consultsms",
				"maskawasub",
				"vickybest",
				"rossytechs",
				"odisco",
				"starnuel",
				"kvdata",
				"gladtidingsdata",
				"easyaccess",
				"uzobestgsm",
				"geodnatechsub",
				"salompay",
				"wapay",
				"legitdataway",
				"frankeyconnect",
				"bello-ventures",
				"sirpdata",
				"fordlink",
				"mercyfound",
				"edivatelecomm",
			],
			checked = [],
			checkedName = [];

		for (let b = 0; b < billerArr.length; b++) {
			if (!name?.toLowerCase()?.includes(billerArr?.[b])) checked?.push(false);
			else {
				checked?.push(true);
				checkedName?.push(billerArr?.[b]);
			}
		}

		if (checked?.every(item => !item))
			return ErrorResponse(
				res,
				400,
				"Name not a preprocessed biller name",
				"name"
			);

		let findBillerExist = await BillerModel.findOne({
			name: name?.toLowerCase(),
		});

		if (findBillerExist)
			return ErrorResponse(res, 400, "Biller name exist", "name");
		console.log({ checked, checkedName });
		if (checkedName?.length > 0) {
			for (let c = 0; c < checkedName.length; c++) {
				let checker = await BillerModel.findOne({
					billerId: { $regex: checkedName?.[c], $options: "i" },
				});

				if (checker)
					return ErrorResponse(
						res,
						400,
						`A semblance of biller name exist: '${checkedName?.[c]}'`,
						"name"
					);
			}
		}

		let newBiller = new BillerModel({
			name: name?.toLowerCase(),
			apiKey,
			email,
			password,
			billerId: checkedName?.[0],
			secondApiKey,
			thirdApiKey,
		});

		await newBiller?.save();

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `added biller ${name?.toUpperCase()}`,
			domain: req?.userDomain,
			reference: newBiller?._id,
			IdPath: "Biller",
			data: newBiller,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Biller ${name} included`,
			data: { ...newBiller?._doc, user: req?.user },
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getBiller = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let priArr = ["superadmin", "developer", "manager"];

		let billers = await BillerModel.find().select(
			priArr?.includes(req?.user?.privilege) ? "" : "name slug billerId"
		);

		res.json({
			msg: `Billers' retrieved successfully`,
			data: billers,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const updateBiller = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { apiKey, email, password, name, secondApiKey, thirdApiKey } =
				req?.body,
			{ biller } = req?.params;

		let errArr = [];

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

		let findBillerExist = await BillerModel.findOne({
			name: name?.toLowerCase(),
		});

		if (findBillerExist && findBillerExist?._id?.toString() !== biller)
			return ErrorResponse(res, 400, "Biller name exist", "name");

		await BillerModel.findByIdAndUpdate(
			biller,
			{
				password: password ? password : findBiller?.password,
				apiKey: apiKey ? apiKey : findBiller?.apiKey,
				thirdApiKey: thirdApiKey ? thirdApiKey : findBiller?.thirdApiKey,
				secondApiKey: secondApiKey ? secondApiKey : findBiller?.secondApiKey,
				email: email ? email : findBiller?.email,
				name: name ? name?.toLowerCase() : findBiller?.name,
			},
			{ new: true }
		);

		let updatedData = await BillerModel.findById(biller);

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `updated biller ${updatedData?.name?.toUpperCase()} entries`,
			domain: req?.userDomain,
			reference: updatedData?._id,
			IdPath: "Biller",
			data: findBiller,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Biller ${updatedData?.name} detail updated`,
			data: updatedData,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const deleteBiller = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { biller } = req?.params;

		let errArr = [];

		let checkIdBiller = isValidObjectId(biller);
		if (!checkIdBiller)
			errArr.push({
				msg: "Invalid biller id",
				param: "biller",
			});
		if (checkIdBiller) {
			var findBiller = await BillerModel.findById(biller).populate();

			if (!findBiller)
				errArr.push({
					msg: "Invalid biller id",
					param: "biller",
				});
		}

		if (errArr?.length > 0) return ErrorResponse(res, 400, "", "", errArr);

		await DataPlanModel.deleteMany({ biller });

		await BillerModel.findByIdAndDelete(biller, { new: true });

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `deleted biller ${findBiller?.name?.toUpperCase()}`,
			domain: req?.userDomain,
			reference: findBiller?._id,
			IdPath: "Biller",
			data: findBiller,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `${findBiller?.name} deleted successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getRingoBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "ringo", $options: "i" },
		});
		// console.log({ tokenBiller });

		try {
			var resp = await axios.post(
				"https://www.api.ringo.ng/api/agent/p2",
				{
					serviceCode: "INFO",
				},
				{
					headers: {
						email: `${
							tokenBiller?.email ? tokenBiller?.email : process.env.RINGO_EMAIL
						}`,
						password: `${
							tokenBiller?.password
								? tokenBiller?.password
								: process.env.RINGO_PASSWORD
						}`,
					},
				}
			);
			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Ringo balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getOgdamsBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "ogdams", $options: "i" },
		});
		try {
			var resp = await axios.get(
					"https://simhosting.ogdams.ng/api/v1/get/balances",
					{
						headers: {
							Authorization: `Bearer ${
								tokenBiller?.apiKey
									? tokenBiller?.apiKey
									: process.env.OGDAMS_KEY
							}`,
						},
					}
				),
				data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Ogdams balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getRPIBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "rpi", $options: "i" },
		});
		try {
			var resp = await axios.get("https://www.rpidatang.com/api/user/", {
				headers: {
					Authorization: `Token ${
						tokenBiller?.apiKey ? tokenBiller?.apiKey : process.env.RPIDATA_KEY
					}`,
				},
			});

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "RPI balance retrieved successfully",
			data: data?.user,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getChosenBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "chosen", $options: "i" },
		});
		try {
			var resp = await axios.get("https://thechosendata.com/api/user", {
				headers: {
					Authorization: `Token ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.CHOOSENDATA_KEY
					}`,
				},
			});

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Choosen balance retrieved successfully",
			data: data?.user,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getMCDBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "mcd", $options: "i" },
		});
		try {
			var resp = await axios.post(
				"https://integration.mcd.5starcompany.com.ng/api/reseller/me",
				{ service: "balance" },
				{
					headers: {
						Authorization: `${
							tokenBiller?.apiKey ? tokenBiller?.apiKey : process.env.MCD_KEY
						}`,
					},
				}
			);

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "MCD balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const addBillerFunding = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { amount, biller } = req?.body,
			errArr = [];

		if (Number(amount) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid amount, kindly double check",
				"amount"
			);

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

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		let newBillerFund = new BillerFundingModel({
			amount,
			biller,
			user: req?.user?._id,
			deviceProperties: req?.deviceInfo,
			billerId: findBiller?.billerId,
		});

		await newBillerFund?.save();

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `added ${numberWithCommas(
				amount
			)} fund for biller ${findBiller?.name?.toUpperCase()}`,
			domain: req?.userDomain,
			reference: newBillerFund?._id,
			IdPath: "BillerFunding",
			data: newBillerFund,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `Biller ${findBiller?.name} fund of ${numberWithCommas(
				amount
			)} included`,
			data: { ...newBillerFund?._doc, user: req?.user },
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getBillerFunding = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { year } = req?.query;

		if (!year) year = moment().format("YYYY");

		let billers = await BillerFundingModel.find({
			createdAt: {
				$gte: new Date(Number(year), 1, 1),
				$lt: new Date(Number(year) + 1, 1, 1),
			},
		})
			.populate("biller user")
			.sort("-createdAt");

		res.json({
			msg: `Billers' funding retrieved successfully`,
			data: billers,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getHusmoBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "husmo", $options: "i" },
		});
		try {
			var resp = await axios.get("https://husmodataapi.com/api/user", {
				headers: {
					Authorization: `Token ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.HUSMODATA_KEY
					}`,
				},
			});

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Husmo balance retrieved successfully",
			data: data?.user,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getHusmoPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "husmo", $options: "i" },
		});
		try {
			var resp = await axios.get("https://husmodataapi.com/api/user", {
					headers: {
						Authorization: `Token ${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.HUSMODATA_KEY
						}`,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedData = {},
				returnedExam = [],
				returnedRecharge = [],
				returnedCables = {},
				dataPLan = data?.Dataplans,
				rechargePLan = data?.recharge,
				cablePLan = data?.Cableplan,
				examPLan = data?.Exam;

			// Exam Sorting
			if (Array?.isArray(examPLan)) {
				examPLan?.map(item =>
					returnedExam?.push({ name: item?.exam_name, amount: item.amount })
				);
			}

			// Cables sorting
			if (cablePLan?.GOTVPLAN) {
				returnedCables = {
					...returnedCables,
					gotv: [
						...cablePLan?.GOTVPLAN?.map(item => {
							return {
								...item,
								cablenameId: 1,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}
			if (cablePLan?.DSTVPLAN) {
				returnedCables = {
					...returnedCables,
					dstv: [
						...cablePLan?.DSTVPLAN?.map(item => {
							return {
								...item,
								cablenameId: 2,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}
			if (cablePLan?.STARTIME) {
				returnedCables = {
					...returnedCables,
					startimes: [
						...cablePLan?.STARTIME?.map(item => {
							return {
								...item,
								cablenameId: 3,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedData = {
					...returnedData,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedData = {
					...returnedData,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedData = {
					...returnedData,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedData = {
					...returnedData,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (rechargePLan?.mtn_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.mtn_pin];
			}
			if (rechargePLan?.glo_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.glo_pin];
			}
			if (rechargePLan?.airtel_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.airtel_pin];
			}
			if (rechargePLan?.["9mobile_pin"]) {
				returnedRecharge = [
					...returnedRecharge,
					...rechargePLan?.["9mobile_pin"],
				];
			}
			returnedData = {
				...returnedData,
				all: [
					...returnedData?.mtn,
					...returnedData?.glo,
					...returnedData?.airtel,
					...returnedData?.["9mobile"],
				],
			};
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		let main = {
			msg: "Husmo data retrieved successfully",
			data: {
				data: returnedData,
				exam: returnedExam,
				cables: returnedCables,
				recharge: returnedRecharge,
			},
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getDataStationBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "datastation", $options: "i" },
		});
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		try {
			var resp = await axios.get(
				`${
					envAlt?.datastationUrl ||
					process.env.DATASTATION_URL ||
					"https://datastation.com.ng"
				}/api/user`,
				{
					headers: {
						Authorization: `Token ${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.DATASTATION_KEY
						}`,
					},
				}
			);

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Data Station balance retrieved successfully",
			data: data?.user,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getDataStationPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "datastation", $options: "i" },
		});
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		try {
			var resp = await axios.get(
					`${
						envAlt?.datastationUrl ||
						process.env.DATASTATION_URL ||
						"https://datastation.com.ng"
					}/api/user`,
					{
						headers: {
							Authorization: `Token ${
								tokenBiller?.apiKey
									? tokenBiller?.apiKey
									: process.env.DATASTATION_KEY
							}`,
						},
					}
				),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedData = {},
				returnedExam = [],
				returnedRecharge = [],
				returnedCables = {},
				dataPLan = data?.Dataplans,
				rechargePLan = data?.recharge,
				cablePLan = data?.Cableplan,
				examPLan = data?.Exam;

			// Exam Sorting
			if (Array?.isArray(examPLan)) {
				examPLan?.map(item =>
					returnedExam?.push({ name: item?.exam_name, amount: item.amount })
				);
			}

			// Cables sorting
			if (cablePLan?.GOTVPLAN) {
				returnedCables = {
					...returnedCables,
					gotv: [
						...cablePLan?.GOTVPLAN?.map(item => {
							return {
								...item,
								cablenameId: 1,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}
			if (cablePLan?.DSTVPLAN) {
				returnedCables = {
					...returnedCables,
					dstv: [
						...cablePLan?.DSTVPLAN?.map(item => {
							return {
								...item,
								cablenameId: 2,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}
			if (cablePLan?.STARTIME) {
				returnedCables = {
					...returnedCables,
					startimes: [
						...cablePLan?.STARTIME?.map(item => {
							return {
								...item,
								cablenameId: 3,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedData = {
					...returnedData,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedData = {
					...returnedData,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedData = {
					...returnedData,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedData = {
					...returnedData,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (rechargePLan?.mtn_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.mtn_pin];
			}
			if (rechargePLan?.glo_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.glo_pin];
			}
			if (rechargePLan?.airtel_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.airtel_pin];
			}
			if (rechargePLan?.["9mobile_pin"]) {
				returnedRecharge = [
					...returnedRecharge,
					...rechargePLan?.["9mobile_pin"],
				];
			}
			returnedData = {
				...returnedData,
				all: [
					...returnedData?.mtn,
					...returnedData?.glo,
					...returnedData?.airtel,
					...returnedData?.["9mobile"],
				],
			};
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		let main = {
			msg: "Data Station data retrieved successfully",
			data: {
				data: returnedData,
				exam: returnedExam,
				cables: returnedCables,
				recharge: returnedRecharge,
			},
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getProviderBalance = async (req, res) => {
	try {
		let nameType;

		if (req?.originalUrl?.includes("/biller/kvdata/balance"))
			nameType = "kvdata";
		if (req?.originalUrl?.includes("/biller/gladtidingsdata/balance"))
			nameType = "gladtidingsdata";
		if (req?.originalUrl?.includes("/biller/geodnatechsub/balance"))
			nameType = "geodnatechsub";
		if (req?.originalUrl?.includes("/biller/bello-ventures/balance"))
			nameType = "bello-ventures";
		if (req?.originalUrl?.includes("/biller/fordlink/balance"))
			nameType = "fordlink";
		if (req?.originalUrl?.includes("/biller/uzobestgsm/balance"))
			nameType = "uzobestgsm";

		if (!nameType) return;

		if (
			[
				"kvdata",
				"datastation",
				"gladtidingsdata",
				"uzobestgsm",
				"geodnatechsub",
				"bello-ventures",
				"fordlink",
			]?.includes(nameType)
		) {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: nameType, $options: "i" },
			});
			let envAltMain = await EnvAlt.find({}),
				envAlt = envAltMain[0];
			try {
				var resp = await axios.get(
					nameType === "datastation"
						? `${
								envAlt?.datastationUrl ||
								process.env.DATASTATION_URL ||
								"https://datastation.com.ng"
						  }/api/user`
						: nameType === "kvdata"
						? `https://kvdata.net/api/user`
						: nameType === "gladtidingsdata"
						? `https://gladtidingsdata.com/api/user`
						: nameType === "geodnatechsub"
						? `https://geodnatechsub.com/api/user`
						: nameType === "bello-ventures"
						? `https://bello-ventures.com/api/user`
						: nameType === "fordlink"
						? `https://fordlink.net/api/user`
						: nameType === "uzobestgsm"
						? `https://uzobestgsm.com/api/user`
						: "",
					{
						headers: {
							Authorization:
								nameType === "datastation"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.DATASTATION_KEY
									  }`
									: nameType === "kvdata"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.KVDATA_KEY
									  }`
									: nameType === "gladtidingsdata"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.GLADTIDINGSDATA_KEY
									  }`
									: nameType === "geodnatechsub"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.GEODNATECHSUB_KEY
									  }`
									: nameType === "bello-ventures"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.BELLO_KEY
									  }`
									: nameType === "fordlink"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.FORDLINK_KEY
									  }`
									: nameType === "uzobestgsm"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.UZOBESTGSM_KEY
									  }`
									: "",
						},
					}
				);

				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}
		}

		res.json({
			msg: `Provider ${nameType} balance retrieved successfully`,
			data: data?.user,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getProviderPlans = async (req, res) => {
	try {
		let nameType;

		if (req?.originalUrl?.includes("/biller/kvdata")) nameType = "kvdata";
		if (req?.originalUrl?.includes("/biller/gladtidingsdata"))
			nameType = "gladtidingsdata";
		if (req?.originalUrl?.includes("/biller/geodnatechsub"))
			nameType = "geodnatechsub";
		if (req?.originalUrl?.includes("/biller/bello-ventures"))
			nameType = "bello-ventures";
		if (req?.originalUrl?.includes("/biller/fordlink")) nameType = "fordlink";
		if (req?.originalUrl?.includes("/biller/uzobestgsm"))
			nameType = "uzobestgsm";

		if (!nameType) return;

		if (
			[
				"kvdata",
				"datastation",
				"gladtidingsdata",
				"uzobestgsm",
				"geodnatechsub",
				"bello-ventures",
				"fordlink",
			]?.includes(nameType)
		) {
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: nameType, $options: "i" },
			});
			let envAltMain = await EnvAlt.find({}),
				envAlt = envAltMain[0];
			try {
				var resp = await axios.get(
					nameType === "datastation"
						? `${
								envAlt?.datastationUrl ||
								process.env.DATASTATION_URL ||
								"https://datastation.com.ng"
						  }/api/user`
						: nameType === "kvdata"
						? `https://kvdata.net/api/user`
						: nameType === "gladtidingsdata"
						? `https://gladtidingsdata.com/api/user`
						: nameType === "geodnatechsub"
						? `https://geodnatechsub.com/api/user`
						: nameType === "bello-ventures"
						? `https://bello-ventures.com/api/user`
						: nameType === "fordlink"
						? `https://fordlink.net/api/user`
						: nameType === "uzobestgsm"
						? `https://uzobestgsm.com/api/user`
						: "",
					{
						headers: {
							Authorization:
								nameType === "datastation"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.DATASTATION_KEY
									  }`
									: nameType === "kvdata"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.KVDATA_KEY
									  }`
									: nameType === "gladtidingsdata"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.GLADTIDINGSDATA_KEY
									  }`
									: nameType === "geodnatechsub"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.GEODNATECHSUB_KEY
									  }`
									: nameType === "bello-ventures"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.BELLO_KEY
									  }`
									: nameType === "fordlink"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.FORDLINK_KEY
									  }`
									: nameType === "uzobestgsm"
									? `Token ${
											tokenBiller?.apiKey
												? tokenBiller?.apiKey
												: process.env.UZOBESTGSM_KEY
									  }`
									: "",
						},
					}
				);

				var data = resp?.data?.data ? resp?.data?.data : resp?.data,
					returnedData = {},
					returnedExam = [],
					returnedRecharge = [],
					returnedCables = {},
					dataPLan = data?.Dataplans,
					rechargePLan = data?.recharge,
					cablePLan = data?.Cableplan,
					examPLan = data?.Exam;

				// Exam Sorting
				if (Array?.isArray(examPLan)) {
					examPLan?.map(item =>
						returnedExam?.push({ name: item?.exam_name, amount: item.amount })
					);
				}

				// Cables sorting
				if (cablePLan?.GOTVPLAN) {
					returnedCables = {
						...returnedCables,
						gotv: [
							...cablePLan?.GOTVPLAN?.map(item => {
								return {
									...item,
									cablenameId: 1,
									code: item?.cableplan_id,
									price: item?.plan_amount,
									name: item?.package,
								};
							}),
						],
					};
				}
				if (cablePLan?.DSTVPLAN) {
					returnedCables = {
						...returnedCables,
						dstv: [
							...cablePLan?.DSTVPLAN?.map(item => {
								return {
									...item,
									cablenameId: 2,
									code: item?.cableplan_id,
									price: item?.plan_amount,
									name: item?.package,
								};
							}),
						],
					};
				}
				if (cablePLan?.STARTIME) {
					returnedCables = {
						...returnedCables,
						startimes: [
							...cablePLan?.STARTIME?.map(item => {
								return {
									...item,
									cablenameId: 3,
									code: item?.cableplan_id,
									price: item?.plan_amount,
									name: item?.package,
								};
							}),
						],
					};
				}

				// Data Sorting
				if (dataPLan?.MTN_PLAN) {
					returnedData = {
						...returnedData,
						mtn: [
							...dataPLan?.MTN_PLAN?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}
				if (dataPLan?.GLO_PLAN) {
					returnedData = {
						...returnedData,
						glo: [
							...dataPLan?.GLO_PLAN?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}
				if (dataPLan?.AIRTEL_PLAN) {
					returnedData = {
						...returnedData,
						airtel: [
							...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}
				if (dataPLan?.["9MOBILE_PLAN"]) {
					returnedData = {
						...returnedData,
						"9mobile": [
							...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
								return {
									...item,
									networkId: item?.network,
									planId: item?.dataplan_id,
									network: item?.plan_network,
								};
							}),
						],
					};
				}
				if (rechargePLan?.mtn_pin) {
					returnedRecharge = [...returnedRecharge, ...rechargePLan?.mtn_pin];
				}
				if (rechargePLan?.glo_pin) {
					returnedRecharge = [...returnedRecharge, ...rechargePLan?.glo_pin];
				}
				if (rechargePLan?.airtel_pin) {
					returnedRecharge = [...returnedRecharge, ...rechargePLan?.airtel_pin];
				}
				if (rechargePLan?.["9mobile_pin"]) {
					returnedRecharge = [
						...returnedRecharge,
						...rechargePLan?.["9mobile_pin"],
					];
				}
				returnedData = {
					...returnedData,
					all: [
						...returnedData?.mtn,
						...returnedData?.glo,
						...returnedData?.airtel,
						...returnedData?.["9mobile"],
					],
				};
			} catch (error) {
				console.log(error.message);
				return res.status(400).json({
					msg: error?.response?.data?.message || error.message,
				});
			}
		}

		let main = {
			msg: `Provider ${nameType} data retrieved successfully`,
			data: {
				data: returnedData,
				exam: returnedExam,
				cables: returnedCables,
				recharge: returnedRecharge,
			},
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getRossyTechsBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "rossytechs", $options: "i" },
		});
		try {
			var resp = await axios.get(`https://rossytechs.com/api/user`, {
				headers: {
					Authorization: `Token ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.ROSSYTECHS_KEY
					}`,
				},
			});

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Rossy Techs balance retrieved successfully",
			data: data?.user,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getRossyTechsPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "rossytechs", $options: "i" },
		});
		try {
			var resp = await axios.get(`https://rossytechs.com/api/user`, {
					headers: {
						Authorization: `Token ${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.ROSSYTECHS_KEY
						}`,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedData = {},
				returnedExam = [],
				returnedRecharge = [],
				returnedCables = {},
				dataPLan = data?.Dataplans,
				rechargePLan = data?.recharge,
				cablePLan = data?.Cableplan,
				examPLan = data?.Exam;

			// Exam Sorting
			if (Array?.isArray(examPLan)) {
				examPLan?.map(item =>
					returnedExam?.push({ name: item?.exam_name, amount: item.amount })
				);
			}

			// Cables sorting
			if (cablePLan?.GOTVPLAN) {
				returnedCables = {
					...returnedCables,
					gotv: [
						...cablePLan?.GOTVPLAN?.map(item => {
							return {
								...item,
								cablenameId: 1,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}
			if (cablePLan?.DSTVPLAN) {
				returnedCables = {
					...returnedCables,
					dstv: [
						...cablePLan?.DSTVPLAN?.map(item => {
							return {
								...item,
								cablenameId: 2,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}
			if (cablePLan?.STARTIME) {
				returnedCables = {
					...returnedCables,
					startimes: [
						...cablePLan?.STARTIME?.map(item => {
							return {
								...item,
								cablenameId: 3,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedData = {
					...returnedData,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedData = {
					...returnedData,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedData = {
					...returnedData,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedData = {
					...returnedData,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (rechargePLan?.mtn_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.mtn_pin];
			}
			if (rechargePLan?.glo_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.glo_pin];
			}
			if (rechargePLan?.airtel_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.airtel_pin];
			}
			if (rechargePLan?.["9mobile_pin"]) {
				returnedRecharge = [
					...returnedRecharge,
					...rechargePLan?.["9mobile_pin"],
				];
			}
			returnedData = {
				...returnedData,
				all: [
					...returnedData?.mtn,
					...returnedData?.glo,
					...returnedData?.airtel,
					...returnedData?.["9mobile"],
				],
			};
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		let main = {
			msg: "Data Station data retrieved successfully",
			data: {
				data: returnedData,
				exam: returnedExam,
				cables: returnedCables,
				recharge: returnedRecharge,
			},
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getMaskawaSubBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "maskawasub", $options: "i" },
		});
		try {
			var resp = await axios.get("https://maskawasub.com/api/user", {
				headers: {
					Authorization: `Token ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.MASKAWASUB_KEY
					}`,
				},
			});

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Maskawa Sub balance retrieved successfully",
			data: data?.user,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getStarnuelBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "starnuel", $options: "i" },
		});
		try {
			var resp = await axios.get("https://starnuel.com.ng/api/user", {
				headers: {
					Authorization: `Token ${
						tokenBiller?.apiKey ? tokenBiller?.apiKey : process.env.STARNUEL_KEY
					}`,
				},
			});

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Starnuel balance retrieved successfully",
			data: data?.user || data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getOdiscoBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "odisco", $options: "i" },
		});
		try {
			var resp = await axios.get(
				`https://odisco.com.ng/api/balance/?apikey=${
					tokenBiller?.apiKey ? tokenBiller?.apiKey : process.env.ODISCO_KEY
				}`
			);

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Odisco balance retrieved successfully",
			data: data?.user || data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getDataMeSolutionBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "datamesolution", $options: "i" },
		});
		try {
			var resp = await axios.get("https://datamesolution.com/api/user", {
				headers: {
					Authorization: `Token ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.DATAMESOLUTION_KEY
					}`,
				},
			});

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Datame Solution balance retrieved successfully",
			data: data?.user,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getDataMeSolutionPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "datamesolution", $options: "i" },
		});
		try {
			var resp = await axios.get("https://datamesolution.com/api/user", {
					headers: {
						Authorization: `Token ${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.DATAMESOLUTION_KEY
						}`,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedData = {},
				returnedExam = [],
				returnedRecharge = [],
				returnedCables = {},
				dataPLan = data?.Dataplans,
				rechargePLan = data?.recharge,
				cablePLan = data?.Cableplan,
				examPLan = data?.Exam;

			// Exam Sorting
			if (Array?.isArray(examPLan)) {
				examPLan?.map(item =>
					returnedExam?.push({ name: item?.exam_name, amount: item.amount })
				);
			}

			// Cables sorting
			if (cablePLan?.GOTVPLAN) {
				returnedCables = {
					...returnedCables,
					gotv: [
						...cablePLan?.GOTVPLAN?.map(item => {
							return {
								...item,
								cablenameId: 1,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}
			if (cablePLan?.DSTVPLAN) {
				returnedCables = {
					...returnedCables,
					dstv: [
						...cablePLan?.DSTVPLAN?.map(item => {
							return {
								...item,
								cablenameId: 2,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}
			if (cablePLan?.STARTIME) {
				returnedCables = {
					...returnedCables,
					startimes: [
						...cablePLan?.STARTIME?.map(item => {
							return {
								...item,
								cablenameId: 3,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedData = {
					...returnedData,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedData = {
					...returnedData,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedData = {
					...returnedData,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedData = {
					...returnedData,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (rechargePLan?.mtn_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.mtn_pin];
			}
			if (rechargePLan?.glo_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.glo_pin];
			}
			if (rechargePLan?.airtel_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.airtel_pin];
			}
			if (rechargePLan?.["9mobile_pin"]) {
				returnedRecharge = [
					...returnedRecharge,
					...rechargePLan?.["9mobile_pin"],
				];
			}
			returnedData = {
				...returnedData,
				all: [
					...returnedData?.mtn,
					...returnedData?.glo,
					...returnedData?.airtel,
					...returnedData?.["9mobile"],
				],
			};
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		let main = {
			msg: "Datame Solution data retrieved successfully",
			data: {
				data: returnedData,
				exam: returnedExam,
				cables: returnedCables,
				recharge: returnedRecharge,
			},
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getMAskawaSubPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "maskawasub", $options: "i" },
		});
		try {
			var resp = await axios.get("https://maskawasub.com/api/user", {
					headers: {
						Authorization: `Token ${
							tokenBiller?.apiKey
								? tokenBiller?.apiKey
								: process.env.MASKAWASUB_KEY
						}`,
					},
				}),
				data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedData = {},
				returnedExam = [],
				returnedRecharge = [],
				returnedCables = {},
				dataPLan = data?.Dataplans,
				rechargePLan = data?.recharge,
				cablePLan = data?.Cableplan,
				examPLan = data?.Exam;

			// Exam Sorting
			if (Array?.isArray(examPLan)) {
				examPLan?.map(item =>
					returnedExam?.push({ name: item?.exam_name, amount: item.amount })
				);
			}

			// Cables sorting
			if (cablePLan?.GOTVPLAN) {
				returnedCables = {
					...returnedCables,
					gotv: [
						...cablePLan?.GOTVPLAN?.map(item => {
							return {
								...item,
								cablenameId: 1,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}
			if (cablePLan?.DSTVPLAN) {
				returnedCables = {
					...returnedCables,
					dstv: [
						...cablePLan?.DSTVPLAN?.map(item => {
							return {
								...item,
								cablenameId: 2,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}
			if (cablePLan?.STARTIME) {
				returnedCables = {
					...returnedCables,
					startimes: [
						...cablePLan?.STARTIME?.map(item => {
							return {
								...item,
								cablenameId: 3,
								code: item?.cableplan_id,
								price: item?.plan_amount,
								name: item?.package,
							};
						}),
					],
				};
			}

			// Data Sorting
			if (dataPLan?.MTN_PLAN) {
				returnedData = {
					...returnedData,
					mtn: [
						...dataPLan?.MTN_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.GLO_PLAN) {
				returnedData = {
					...returnedData,
					glo: [
						...dataPLan?.GLO_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.AIRTEL_PLAN) {
				returnedData = {
					...returnedData,
					airtel: [
						...dataPLan?.AIRTEL_PLAN?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (dataPLan?.["9MOBILE_PLAN"]) {
				returnedData = {
					...returnedData,
					"9mobile": [
						...dataPLan?.["9MOBILE_PLAN"]?.ALL?.map(item => {
							return {
								...item,
								networkId: item?.network,
								planId: item?.dataplan_id,
								network: item?.plan_network,
							};
						}),
					],
				};
			}
			if (rechargePLan?.mtn_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.mtn_pin];
			}
			if (rechargePLan?.glo_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.glo_pin];
			}
			if (rechargePLan?.airtel_pin) {
				returnedRecharge = [...returnedRecharge, ...rechargePLan?.airtel_pin];
			}
			if (rechargePLan?.["9mobile_pin"]) {
				returnedRecharge = [
					...returnedRecharge,
					...rechargePLan?.["9mobile_pin"],
				];
			}
			returnedData = {
				...returnedData,
				all: [
					...returnedData?.mtn,
					...returnedData?.glo,
					...returnedData?.airtel,
					...returnedData?.["9mobile"],
				],
			};
		} catch (error) {
			console.log(error.message);
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		let main = {
			msg: "Maskawa Sub data retrieved successfully",
			data: {
				data: returnedData,
				exam: returnedExam,
				cables: returnedCables,
				recharge: returnedRecharge,
			},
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getTeetopBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "teetop", $options: "i" },
		});
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		try {
			var resp = await axios.get("/wallet/manage-wallet-balance", {
				headers: {
					Authorization: `Bearer ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.TEETOP_API_KEY
					}`,
				},
				baseURL: envAlt?.teetopApiEndpoint || process.env.TEETOP_API_ENDPOINT,
			});

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log({
				err: error.message,
				errData: error?.response?.data,
				mainErrData: error?.response?.data?.error,
				mainErrDataObj: error?.response?.data?.error?.[0],
			});
			return res.status(400).json({
				msg:
					error?.response?.data?.error?.[0]?.message ||
					error?.response?.data?.error?.[0]?.msg ||
					error.message,
			});
		}

		res.json({
			msg: "Teetop balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getTeetopDataPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "teetop", $options: "i" },
		});

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		try {
			var resPackage = await axios.get(`/cables`, {
				headers: {
					Authorization: `Bearer ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.TEETOP_API_KEY
					}`,
				},
				baseURL: envAlt?.teetopApiEndpoint || process.env.TEETOP_API_ENDPOINT,
			});
		} catch (error) {
			console.log({ errorAPI: error.response?.data, message: error?.message });
			let er = error?.response?.data?.message
				? error?.response?.data?.message
				: error?.message;
			return ErrorResponse(
				res,
				400,
				er === "Server Error" || er?.includes("getaddrinfo")
					? "Service currently unavailable, try again later"
					: er,
				"teetop"
			);
		}

		try {
			var resData = await axios.get(`/data`, {
				headers: {
					Authorization: `Bearer ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.TEETOP_API_KEY
					}`,
				},
				baseURL: envAlt?.teetopApiEndpoint || process.env.TEETOP_API_ENDPOINT,
			});
		} catch (error) {
			console.log({ errorAPI: error.response?.data, message: error?.message });
			let er = error?.response?.data?.message
				? error?.response?.data?.message
				: error?.message;
			return ErrorResponse(
				res,
				400,
				er === "Server Error" || er?.includes("getaddrinfo")
					? "Service currently unavailable, try again later"
					: er,
				"teetop"
			);
		}
		// console.log({ resPackage: resPackage?.data, resData: resData?.data });
		let main = {
			msg: "Teetop data retrieved successfully",
			data: {
				cables: {
					packages: {
						dstv: resPackage?.data?.data?.dstv,
						gotv: resPackage?.data?.data?.gotv,
						startimes: resPackage?.data?.data?.startimes,
					},
				},
				data: [
					...resData?.data?.data?.map(item => {
						return { ...item, networkId: item?.network };
					}),
				],
			},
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};
export const getVickyBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "vickybest", $options: "i" },
		});
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		try {
			var resp = await axios.get("/wallet/manage-wallet-balance", {
				headers: {
					Authorization: `Bearer ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.VICKYBEST_API_KEY
					}`,
				},
				baseURL:
					envAlt?.vickybestApiEndpoint || process.env.VICKYBEST_API_ENDPOINT,
			});

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log({
				err: error.message,
				errData: error?.response?.data,
				mainErrData: error?.response?.data?.error,
				mainErrDataObj: error?.response?.data?.error?.[0],
			});
			return res.status(400).json({
				msg:
					error?.response?.data?.error?.[0]?.message ||
					error?.response?.data?.error?.[0]?.msg ||
					error.message,
			});
		}

		res.json({
			msg: "Vickybest balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getVickyDataPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "vickybest", $options: "i" },
		});

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		try {
			var resPackage = await axios.get(`/cables`, {
				headers: {
					Authorization: `Bearer ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.VICKYBEST_API_KEY
					}`,
				},
				baseURL:
					envAlt?.vickybestApiEndpoint || process.env.VICKYBEST_API_ENDPOINT,
			});
		} catch (error) {
			console.log({ errorAPI: error.response?.data, message: error?.message });
			let er = error?.response?.data?.message
				? error?.response?.data?.message
				: error?.message;
			return ErrorResponse(
				res,
				400,
				er === "Server Error" || er?.includes("getaddrinfo")
					? "Service currently unavailable, try again later"
					: er,
				"vickybest"
			);
		}

		try {
			var resData = await axios.get(`/data`, {
				headers: {
					Authorization: `Bearer ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.VICKYBEST_API_KEY
					}`,
				},
				baseURL:
					envAlt?.vickybestApiEndpoint || process.env.VICKYBEST_API_ENDPOINT,
			});
		} catch (error) {
			console.log({ errorAPI: error.response?.data, message: error?.message });
			let er = error?.response?.data?.message
				? error?.response?.data?.message
				: error?.message;
			return ErrorResponse(
				res,
				400,
				er === "Server Error" || er?.includes("getaddrinfo")
					? "Service currently unavailable, try again later"
					: er,
				"vickybest"
			);
		}
		// console.log({ resPackage: resPackage?.data, resData: resData?.data });
		let main = {
			msg: "Vickybest data retrieved successfully",
			data: {
				cables: {
					packages: {
						dstv: resPackage?.data?.data?.dstv,
						gotv: resPackage?.data?.data?.gotv,
						startimes: resPackage?.data?.data?.startimes,
					},
				},
				data: [
					...resData?.data?.data?.map(item => {
						return { ...item, networkId: item?.network };
					}),
				],
			},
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getMoavoxpayBalance = async (req, res) => {
	try {
		let nameType = "";

		if (req?.originalUrl?.includes("/biller/moavoxpay/balance"))
			nameType = "moavoxpay";
		if (req?.originalUrl?.includes("/biller/mercyfound/balance"))
			nameType = "mercyfound";

		if (!nameType) return;

		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: nameType, $options: "i" },
		});
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		try {
			var resp = await axios.get("/wallet/manage-wallet-balance", {
				headers: {
					Authorization:
						nameType === "mercyfound"
							? `Bearer ${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.MECRYFOUND_API_KEY
							  }`
							: `Bearer ${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.MOAVOXPAY_API_KEY
							  }`,
				},
				baseURL:
					nameType === "mercyfound"
						? envAlt?.mercyfoundApiEndpoint ||
						  process.env.MERCYFOUND_API_ENDPOINT
						: envAlt?.moavoxpayApiEndpoint ||
						  process.env.MOAVOXPAY_API_ENDPOINT,
			});

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log({
				err: error.message,
				errData: error?.response?.data,
				mainErrData: error?.response?.data?.error,
				mainErrDataObj: error?.response?.data?.error?.[0],
			});
			return res.status(400).json({
				msg:
					error?.response?.data?.error?.[0]?.message ||
					error?.response?.data?.error?.[0]?.msg ||
					error.message,
			});
		}

		res.json({
			msg: `${nameType} pay balance retrieved successfully`,
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getMoavoxpayDataPlans = async (req, res) => {
	try {
		let nameType = "";

		if (req?.originalUrl?.includes("/biller/moavoxpay")) nameType = "moavoxpay";
		if (req?.originalUrl?.includes("/biller/mercyfound"))
			nameType = "mercyfound";

		if (!nameType) return;

		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: nameType, $options: "i" },
		});

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		try {
			var resPackage = await axios.get(`/cables`, {
				headers: {
					Authorization:
						nameType === "mercyfound"
							? `Bearer ${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.MECRYFOUND_API_KEY
							  }`
							: `Bearer ${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.MOAVOXPAY_API_KEY
							  }`,
				},
				baseURL:
					nameType === "mercyfound"
						? envAlt?.mercyfoundApiEndpoint ||
						  process.env.MERCYFOUND_API_ENDPOINT
						: envAlt?.moavoxpayApiEndpoint ||
						  process.env.MOAVOXPAY_API_ENDPOINT,
			});
		} catch (error) {
			console.log({ errorAPI: error.response?.data, message: error?.message });
			let er = error?.response?.data?.message
				? error?.response?.data?.message
				: error?.message;
			return ErrorResponse(
				res,
				400,
				er === "Server Error" || er?.includes("getaddrinfo")
					? "Service currently unavailable, try again later"
					: er,
				"moavox"
			);
		}

		try {
			var resData = await axios.get(`/data`, {
				headers: {
					Authorization:
						nameType === "mercyfound"
							? `Bearer ${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.MECRYFOUND_API_KEY
							  }`
							: `Bearer ${
									tokenBiller?.apiKey
										? tokenBiller?.apiKey
										: process.env.MOAVOXPAY_API_KEY
							  }`,
				},
				baseURL:
					nameType === "mercyfound"
						? envAlt?.mercyfoundApiEndpoint ||
						  process.env.MERCYFOUND_API_ENDPOINT
						: envAlt?.moavoxpayApiEndpoint ||
						  process.env.MOAVOXPAY_API_ENDPOINT,
			});
		} catch (error) {
			console.log({ errorAPI: error.response?.data, message: error?.message });
			let er = error?.response?.data?.message
				? error?.response?.data?.message
				: error?.message;
			return ErrorResponse(
				res,
				400,
				er === "Server Error" || er?.includes("getaddrinfo")
					? "Service currently unavailable, try again later"
					: er,
				"moavox"
			);
		}
		// console.log({ resPackage: resPackage?.data, resData: resData?.data });
		let main = {
			msg: `${nameType} data retrieved successfully`,
			data: {
				cables: {
					packages: {
						dstv: resPackage?.data?.data?.dstv,
						gotv: resPackage?.data?.data?.gotv,
						startimes: resPackage?.data?.data?.startimes,
					},
				},
				data: [
					...resData?.data?.data?.map(item => {
						return { ...item, networkId: item?.network };
					}),
				],
			},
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getKemtechBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "kemtech", $options: "i" },
		});
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		try {
			var resp = await axios.get("/wallet/manage-wallet-balance", {
				headers: {
					Authorization: `Bearer ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.KEMTECH_API_KEY
					}`,
				},
				baseURL: envAlt?.kemtechApiEndpoint || process.env.KEMTECH_API_ENDPOINT,
			});

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log({
				err: error.message,
				errData: error?.response?.data,
				mainErrData: error?.response?.data?.error,
				mainErrDataObj: error?.response?.data?.error?.[0],
			});
			return res.status(400).json({
				msg:
					error?.response?.data?.error?.[0]?.message ||
					error?.response?.data?.error?.[0]?.msg ||
					error.message,
			});
		}

		res.json({
			msg: "Kemtech pay balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getKemtechDataPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "kemtech", $options: "i" },
		});

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		try {
			var resPackage = await axios.get(`/cables`, {
				headers: {
					Authorization: `Bearer ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.KEMTECH_API_KEY
					}`,
				},
				baseURL: envAlt?.kemtechApiEndpoint || process.env.KEMTECH_API_ENDPOINT,
			});
		} catch (error) {
			console.log({ errorAPI: error.response?.data, message: error?.message });
			let er = error?.response?.data?.message
				? error?.response?.data?.message
				: error?.message;
			return ErrorResponse(
				res,
				400,
				er === "Server Error" || er?.includes("getaddrinfo")
					? "Service currently unavailable, try again later"
					: er,
				"kemtech"
			);
		}

		try {
			var resData = await axios.get(`/data`, {
				headers: {
					Authorization: `Bearer ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.KEMTECH_API_KEY
					}`,
				},
				baseURL: envAlt?.kemtechApiEndpoint || process.env.KEMTECH_API_ENDPOINT,
			});
		} catch (error) {
			console.log({ errorAPI: error.response?.data, message: error?.message });
			let er = error?.response?.data?.message
				? error?.response?.data?.message
				: error?.message;
			return ErrorResponse(
				res,
				400,
				er === "Server Error" || er?.includes("getaddrinfo")
					? "Service currently unavailable, try again later"
					: er,
				"kemtech"
			);
		}
		// console.log({ resPackage: resPackage?.data, resData: resData?.data });
		let main = {
			msg: "Kemtech data retrieved successfully",
			data: {
				cables: {
					packages: {
						dstv: resPackage?.data?.data?.dstv,
						gotv: resPackage?.data?.data?.gotv,
						startimes: resPackage?.data?.data?.startimes,
					},
				},
				data: [
					...resData?.data?.data?.map(item => {
						return { ...item, networkId: item?.network };
					}),
				],
			},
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getHonourworldBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "honourworld", $options: "i" },
		});
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		try {
			var resp = await axios.get("/wallet/manage-wallet-balance", {
				headers: {
					Authorization: `Bearer ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.HONOURWORLD_API_KEY
					}`,
				},
				baseURL:
					// ? process.env.HONOURWORLD_API_ENDPOINT2 ||
					//   process.env.HONOURWORLD_API_ENDPOINT
					envAlt?.honourworldApiEndpoint ||
					"https://api.honourworld.com/api/v2",
			});

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log({
				err: error.message,
				errData: error?.response?.data,
				mainErrData: error?.response?.data?.error,
				mainErrDataObj: error?.response?.data?.error?.[0],
			});
			return res.status(400).json({
				msg:
					error?.response?.data?.error?.[0]?.message ||
					error?.response?.data?.error?.[0]?.msg ||
					error.message,
			});
		}

		res.json({
			msg: "Honourworld balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getHonourworldDataPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "honourworld", $options: "i" },
		});

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		try {
			var resPackage = await axios.get(`/cables`, {
				headers: {
					Authorization: `Bearer ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.HONOURWORLD_API_KEY
					}`,
				},
				baseURL:
					// ? process.env.HONOURWORLD_API_ENDPOINT2 ||
					//   process.env.HONOURWORLD_API_ENDPOINT
					envAlt?.honourworldApiEndpoint ||
					"https://api.honourworld.com/api/v2",
			});
		} catch (error) {
			console.log({ errorAPI: error.response?.data, message: error?.message });
			let er = error?.response?.data?.message
				? error?.response?.data?.message
				: error?.message;
			return ErrorResponse(
				res,
				400,
				er === "Server Error" || er?.includes("getaddrinfo")
					? "Service currently unavailable, try again later"
					: er,
				"honourworld"
			);
		}

		try {
			var resData = await axios.get(`/data`, {
				headers: {
					Authorization: `Bearer ${
						tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.HONOURWORLD_API_KEY
					}`,
				},
				baseURL:
					// ? process.env.HONOURWORLD_API_ENDPOINT2 ||
					//   process.env.HONOURWORLD_API_ENDPOINT
					envAlt?.honourworldApiEndpoint ||
					"https://api.honourworld.com/api/v2",
			});
		} catch (error) {
			console.log({ errorAPI: error.response?.data, message: error?.message });
			let er = error?.response?.data?.message
				? error?.response?.data?.message
				: error?.message;
			return ErrorResponse(
				res,
				400,
				er === "Server Error" || er?.includes("getaddrinfo")
					? "Service currently unavailable, try again later"
					: er,
				"honourworld"
			);
		}
		// console.log({ resPackage: resPackage?.data, resData: resData?.data });
		let main = {
			msg: "Honourworld data retrieved successfully",
			data: {
				cables: {
					packages: {
						dstv: resPackage?.data?.data?.dstv,
						gotv: resPackage?.data?.data?.gotv,
						startimes: resPackage?.data?.data?.startimes,
					},
				},
				data: [
					...resData?.data?.data?.map(item => {
						return { ...item, networkId: item?.network };
					}),
				],
			},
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getClubKonnectBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "clubkonnect", $options: "i" },
		});
		try {
			var resp = await axios.get(
				`https://www.nellobytesystems.com/APIWalletBalanceV1.asp?UserID=${
					tokenBiller?.apiKey || process.env.CLUBKONNECT_USERID
				}&APIKey=${
					tokenBiller?.secondApiKey || process.env.CLUBKONNECT_API_KEY
				}`
			);

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log({ err: error.message, errData: error?.response?.data });
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Club Konnect balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getClubKonnectDataPlans = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "clubkonnect", $options: "i" },
		});
		try {
			var resp = await axios.get(
				`https://www.nellobytesystems.com/APIDatabundlePlansV2.asp?UserID=${
					tokenBiller?.apiKey || process.env.CLUBKONNECT_USERID
				}`
			);

			var data = resp?.data?.data ? resp?.data?.data : resp?.data,
				returnedData = {};
			console.log({ data });
			if (data?.MOBILE_NETWORK?.MTN) {
				returnedData = {
					...returnedData,
					mtn: [
						...data?.MOBILE_NETWORK?.MTN?.[0]?.PRODUCT?.map(item => {
							return {
								...item,
								networkId: data?.MOBILE_NETWORK?.MTN?.[0]?.ID,
								planId: item?.PRODUCT_ID,
								network: "MTN",
							};
						}),
					],
				};
			}
			if (data?.MOBILE_NETWORK?.Glo) {
				returnedData = {
					...returnedData,
					glo: [
						...data?.MOBILE_NETWORK?.Glo?.[0]?.PRODUCT?.map(item => {
							return {
								...item,
								networkId: data?.MOBILE_NETWORK?.Glo?.[0]?.ID,
								planId: item?.PRODUCT_ID,
								network: "GLO",
							};
						}),
					],
				};
			}
			if (data?.MOBILE_NETWORK?.Airtel) {
				returnedData = {
					...returnedData,
					airtel: [
						...data?.MOBILE_NETWORK?.Airtel?.[0]?.PRODUCT?.map(item => {
							return {
								...item,
								networkId: data?.MOBILE_NETWORK?.Airtel?.[0]?.ID,
								planId: item?.PRODUCT_ID,
								network: "AIRTEL",
							};
						}),
					],
				};
			}
			if (data?.MOBILE_NETWORK?.m_9mobile) {
				returnedData = {
					...returnedData,
					["9mobile"]: [
						...data?.MOBILE_NETWORK?.m_9mobile?.[0]?.PRODUCT?.map(item => {
							return {
								...item,
								networkId: data?.MOBILE_NETWORK?.m_9mobile?.[0]?.ID,
								planId: item?.PRODUCT_ID,
								network: "9MOBILE",
							};
						}),
					],
				};
			}
			returnedData = {
				...returnedData,
				all: [
					...returnedData?.mtn,
					...returnedData?.glo,
					...returnedData?.airtel,
					...returnedData?.["9mobile"],
				],
			};
		} catch (error) {
			console.log({ err: error.message, errData: error?.response?.data });
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Club Konnect data plans successfully",
			data: returnedData,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getConsultSMSBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "consultsms", $options: "i" },
		});
		try {
			var resp = await axios.get(
				`http://dconsultsms.com/api/v1/http.php?api_key=${
					tokenBiller?.apiKey || process.env.CONSULTSMS_API_KEY
				}&balance=true`
			);

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			console.log({ consult: resp?.data });
		} catch (error) {
			console.log({ err: error.message, errData: error?.response?.data });
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Consult SMS balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getTermiiSMSBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "termii", $options: "i" },
		});
		try {
			var resp = await axios.get(
				`https://api.ng.termii.com/api/get-balance?api_key=${
					tokenBiller?.apiKey || process.env.TERMII_API_KEY
				}`
			);

			var data = resp?.data?.data || resp?.data;
			console.log({ termii: resp?.data });
		} catch (error) {
			console.log({ err: error.message, errData: error?.response?.data });
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Termii SMS balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getEasyAccessBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "easyaccess", $options: "i" },
		});
		try {
			var resp = await axios.get(
				`https://easyaccess.com.ng/api/wallet_balance.php`,
				{
					headers: {
						AuthorizationToken: tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.EASYACCESS_KEY,
					},
				}
			);

			var data = resp?.data?.data || resp?.data;
			console.log({ easyaccess: resp?.data });
		} catch (error) {
			console.log({ err: error.message, errData: error?.response?.data });
			return res.status(400).json({
				msg: error?.response?.data?.message || error.message,
			});
		}

		res.json({
			msg: "Easyaccess balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getUzoBestBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "uzobest", $options: "i" },
		});
		try {
			var resp = await axios.get(
				// "https://uzobestgsm.ng/api/v1/user_balance"
				"https://uzobestgsm.com/api/user/",
				{
					headers: {
						Authorization: tokenBiller?.apiKey
							? tokenBiller?.apiKey
							: process.env.UZOBEST_KEY,
					},
				}
			);

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
		} catch (error) {
			console.log({
				err: error.message,
				errData: error?.response?.data,
				config: error?.response,
			});
			return res.status(400).json({
				msg: error.message,
			});
		}

		res.json({
			msg: "Uzobest balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getFrankeyConnectToken = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "frankeyconnect", $options: "i" },
			}),
			existingToken = tokenBiller?.token,
			canUseToken = false;
		// console.log({ tokenBiller });

		// Your email and password
		const email = tokenBiller?.email || process.env.FRANKEYCONNECT_EMAIL;
		const password =
			tokenBiller?.password || process.env.FRANKEYCONNECT_PASSWORD;

		// Encode to Base64
		const token = Buffer.from(`${email}:${password}`, "utf-8").toString(
			"base64"
		);

		console.log({
			encoding: token,
			decoding: Buffer.from(token, "base64").toString("utf-8"),
		});
		if (existingToken) {
			try {
				var resp = await axios.get("https://frankeyconnect.com/api/user", {
					headers: {
						Authorization: `Token ${existingToken}`,
					},
				});

				var userDetails = resp?.data?.data ? resp?.data?.data : resp?.data;
				console.log({ userDetails });
				canUseToken = true;
			} catch (error) {
				console.log(error.message, {
					nameType,
					error: error?.response?.data,
					// config: error?.response,
				});
			}
		}

		if (!canUseToken)
			try {
				var resp = await axios.get("https://frankeyconnect.com/api/get-token", {
					headers: {
						Authorization: `Basic ${token}`,
					},
				});

				var data = resp?.data?.data ? resp?.data?.data : resp?.data;
				await BillerModel.findByIdAndUpdate(tokenBiller?._id, {
					token: data?.AccessToken,
				});
				console.log({ newToken: data });

				// frankeyconnectToken = data;
			} catch (error) {
				console.log(error.message, {
					nameType,
					error: error?.response?.data,
					// config: error?.response,
				});
				return res.status(400).json({
					error: [
						{
							msg: error?.response?.data?.message || error.message,
						},
					],
				});
			}

		res.json({
			msg: "Frankeyconnect Token retrieved successfully",
			data: canUseToken ? existingToken : data?.AccessToken,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getFrankeyConnectBalance = async (req, res) => {
	try {
		try {
			var resp = await axios.get(
					`${req?.headers.host?.includes("localhost") ? "http" : "https"}://${
						req?.headers.host
					}/api/v1/biller/frankeyconnect/token`,
					{
						headers: {
							"Authorization": req.header("Authorization"),
							"InApp": req?.header("Authorization"),
							"frontend-source": req?.header("frontend-source"),
						},
					}
				),
				tokenData = resp?.data?.data || resp?.data;
		} catch (error) {
			console.log({ error });
		}

		try {
			var resp = await axios.get("https://frankeyconnect.com/api/user", {
				headers: {
					Authorization: `Token ${tokenData}`,
				},
			});

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			// frankeyconnectToken = data;
		} catch (error) {
			console.log(error.message, {
				nameType: "frankeyconnect",
				error: error?.response?.data,
				// config: error?.response,
			});
			return res.status(400).json({
				error: [
					{
						msg: error?.response?.data?.message || error.message,
					},
				],
			});
		}

		res.json({
			msg: "Frankeyconnect balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getFrankeyConnectDataPlans = async (req, res) => {
	try {
		try {
			var resp = await axios.get(
					`${req?.headers.host?.includes("localhost") ? "http" : "https"}://${
						req?.headers.host
					}/api/v1/biller/frankeyconnect/token`,
					{
						headers: {
							"Authorization": req.header("Authorization"),
							"InApp": req?.header("Authorization"),
							"frontend-source": req?.header("frontend-source"),
						},
					}
				),
				tokenData = resp?.data?.data || resp?.data;
		} catch (error) {
			console.log({ error });
		}

		console.log({ tokenData });

		try {
			var resp = await axios.get(
				// `https://frankeyconnect.com/api/get-data-plans`,
				`https://frankeyconnect.com/api/get-data-plans?network=1&type=SME`,
				{
					headers: {
						Authorization: `Token ${tokenData}`,
					},
				}
			);

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			// frankeyconnectToken = data;
		} catch (error) {
			console.log(error.message, {
				nameType: "frankeyconnect",
				error: error?.response?.data,
				config: error?.response?.data?.errors?.network,
				config2: error?.response?.data?.errors?.type,
			});
			return res.status(400).json({
				error: [
					{
						msg: error?.response?.data?.message || error.message,
					},
				],
			});
		}

		console.log({ data });

		res.json({
			msg: "Frankeyconnect data plans retrieved successfully",
			data: [
				...data?.map(item => {
					return {
						...item,
						networkId:
							item?.network === "MTN"
								? 1
								: item?.network === "GLO"
								? 3
								: item?.network === "AIRTEL"
								? 2
								: item?.network === "9MOBILE"
								? 4
								: "",
						planId: item?.id,
					};
				}),
			],
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getLegitdatawayBalance = async (req, res) => {
	try {
		let nameType;

		if (req?.originalUrl?.includes("/biller/legitdataway/balance"))
			nameType = "legitdataway";
		if (req?.originalUrl?.includes("/biller/pearstelecom/balance"))
			nameType = "pearstelecom";

		if (!nameType) return;

		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: nameType, $options: "i" },
		});
		// console.log({ tokenBiller });

		// Your email and password
		const email = tokenBiller?.email || process.env.LEGITDATAWAY_EMAIL;
		const password = tokenBiller?.password || process.env.LEGITDATAWAY_PASSWORD;

		// Encode to Base64
		const token = Buffer.from(`${email}:${password}`, "utf-8").toString(
			"base64"
		);

		console.log({
			encoding: token,
			decoding: Buffer.from(token, "base64").toString("utf-8"),
		});

		try {
			var resp = await axios.post(
				nameType === "pearstelecom"
					? "https://pearstelecoms.com/api/user"
					: "https://legitdataway.com/api/user",
				{},
				{
					headers: {
						Authorization: `Basic ${token}`,
					},
				}
			);

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			// await BillerModel.findByIdAndUpdate(tokenBiller?._id, {
			// 	token: data?.AccessToken,
			// });
			console.log({ newToken: data });

			// frankeyconnectToken = data;
		} catch (error) {
			console.log(error.message, {
				nameType,
				error: error?.response?.data,
				// config: error?.response,
			});
			return res.status(400).json({
				error: [
					{
						msg: error?.response?.data?.message || error.message,
					},
				],
			});
		}

		res.json({
			msg: `${nameType} Balance retrieved successfully`,
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getSalompayBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "salompay", $options: "i" },
		});
		console.log({ tokenBiller });

		const token = tokenBiller?.apiKey || process.env.SALOMPAY_API_KEY;

		try {
			var resp = await axios.post(
				"https://get.salompay.com/api/v1/user",
				{},
				{
					headers: {
						Authorization: `Token ${token}`,
					},
				}
			);

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			console.log({ newToken: data });

			// frankeyconnectToken = data;
		} catch (error) {
			console.log(error.message, {
				nameType: "salompay",
				error: error?.response?.data,
				// config: error?.response,
			});
			return res.status(400).json({
				error: [
					{
						msg: error?.response?.data?.message || error.message,
					},
				],
			});
		}

		res.json({
			msg: "Salompay Balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getWapayBalance = async (req, res) => {
	try {
				let nameType = "";

		if (req?.originalUrl?.includes("/biller/wapay/balance"))
			nameType = "wapay";
		if (req?.originalUrl?.includes("/biller/edivatelecomm/balance"))
			nameType = "edivatelecomm";

		if (!nameType) return;

		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: nameType, $options: "i" },
		});
		console.log({ tokenBiller });

		const token = tokenBiller?.apiKey || process.env.WAPAY_API_KEY;

		try {
			var resp = await axios.get(
				nameType === "edivatelecomm"
					? "https://edivatelecomm.com.ng/api/user/"
					: "https://wapay.com.ng/api/user",
				{
					headers: {
						Authorization: `Token ${token}`,
					},
				}
			);

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			console.log({ newToken: data });

		} catch (error) {
			console.log(error.message, {
				nameType,
				error: error?.response?.data,
				// config: error?.response,
			});
			return res.status(400).json({
				error: [
					{
						msg: error?.response?.data?.message || error.message,
					},
				],
			});
		}

		res.json({
			msg: `${nameType} Balance retrieved successfully`,
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getSirpdataBalance = async (req, res) => {
	try {
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "sirpdata", $options: "i" },
		});
		console.log({ tokenBiller });

		const token = tokenBiller?.apiKey || process.env.SIRPDATA_API_KEY;

		try {
			var resp = await axios.post(
				"https://sirpdata.com/api/balance",
				{},
				{
					headers: {
						Authentication: `Token ${token}`,
					},
				}
			);

			var data = resp?.data?.data ? resp?.data?.data : resp?.data;
			console.log({ newToken: data });

			// frankeyconnectToken = data;
		} catch (error) {
			console.log(error.message, {
				nameType: "sirpdata",
				error: error?.response?.data,
				// config: error?.response,
			});
			return res.status(400).json({
				error: [
					{
						msg: error?.response?.data?.message || error.message,
					},
				],
			});
		}

		res.json({
			msg: "Sirpdata Balance retrieved successfully",
			data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			msg: error?.response?.data?.message || error.message,
		});
	}
};

export const getSirpdataDataPlans = async (req, res) => {
	try {
		let networkArr = ["mtn", "airtel", "glo", "9mobile"],
			returnedData = [];
		let tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "sirpdata", $options: "i" },
		});

		for (let n = 0; n < networkArr.length; n++) {
			try {
				let url = `https://sirpdata.com/api/fetch_direct_gifting_bundles`;
				var resp = await axios.post(
					url,
					{
						networkId: n + 1,
					},
					{
						headers: {
							Authentication: `Token ${
								tokenBiller?.apiKey
									? tokenBiller?.apiKey
									: process.env.SIRPDATA_KEY
							}`,
						},
					}
				);
				var data = resp?.data?.description?.bundles || resp?.data,
					newData = [];
				// console.log({ data }, networkArr?.[n], "vtpass", { net: networkArr });
				for (let s = 0; s < data?.length; s++) {
					newData?.push({
						...data?.[s],
						networkId: n + 1,
						planId: data?.[s]?.planId,
						price: data?.[s]?.networkPrice,
						name: data?.[s]?.planName,
						network: networkArr?.[n]?.toUpperCase(),
					});
				}
				returnedData = [...returnedData, ...newData];
			} catch (error) {
				console.log(
					error.message,
					{
						error: error?.response?.data,
					},
					"data side"
				);
				if (!req?.header("InApp"))
					return res.status(400).json({
						msg:
							error?.response?.data?.content?.errors ||
							error?.response?.data?.message ||
							error.message,
					});
			}
		}

		let cablesArr = ["dstv", "gotv", "startimes"],
			returnedCables = {};

		for (let n = 0; n < cablesArr.length; n++) {
			try {
				let url = `https://sirpdata.com/api/fetch_cable_tv_bouquets`;
				var resp = await axios.post(
					url,
					{
						cableType: cablesArr?.[n]?.toUpperCase(),
					},
					{
						headers: {
							Authentication: `Token ${
								tokenBiller?.apiKey
									? tokenBiller?.apiKey
									: process.env.SIRPDATA_KEY
							}`,
						},
					}
				);
				var data = resp?.data?.description?.bouquets || resp?.data,
					newData = [];

				for (let s = 0; s < data?.length; s++) {
					newData?.push({
						...data?.[s],
						code: data?.[s]?.planId,
						price: data?.[s]?.providerPrice,
						name: data?.[s]?.planName,
						cable: cablesArr?.[n]?.toUpperCase(),
					});
				}
				returnedCables = {
					...returnedCables,
					[cablesArr?.[n]]: newData,
				};
			} catch (error) {
				console.log(
					error.message,
					{
						error: error?.response?.data,
					},
					"cables side"
				);
				if (!req?.header("InApp"))
					return res.status(400).json({
						msg:
							error?.response?.data?.content?.errors ||
							error?.response?.data?.message ||
							error.message,
					});
			}
		}

		let main = {
			msg: "Sirpdata data retrieved successfully",
			data: { data: returnedData, cables: returnedCables },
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
			msg: error?.response?.data?.message || error.message,
		});
	}
};