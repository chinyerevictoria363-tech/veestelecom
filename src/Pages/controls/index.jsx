import React, { useEffect, useContext } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Container } from "reactstrap";
import { GlobalState } from "../../Data/Context";

const Controls = () => {
	let { setStateName, getBillerData } = useContext(GlobalState);
	useEffect(() => {
		setStateName("Controls");
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	let navigate = useNavigate(),
		params = useParams(),
		controlsTab = [
			{
				name: "manage biller",
				type: "link",
				link: `/${params?.page}/biller`,
				color: "linear-gradient(90deg, #DE0DE2 16.14%, #0E102D 101.45%)",
				textColor: "white",
			},
			{
				name: "manage network",
				type: "link",
				link: `/${params?.page}/network`,
				color: "linear-gradient(96.86deg, #F2E553 18.88%, #FF9900 125.77%)",
			},
			{
				textColor: "white",
				name: "manage products",
				type: "link",
				link: `/${params?.page}/manage-products`,
				color: "linear-gradient(90deg, #F45F83 16.14%, #9E1A2A 101.45%)",
			},
			{
				name: "manage category",
				type: "link",
				link: `/${params?.page}/category`,
				color: "linear-gradient(90.18deg, #3199B7 -52.19%, #144468 81.92%)",
				textColor: "white",
			},
			{
				name: "manage data plans",
				type: "link",
				link: `/${params?.page}/data`,
				color:
					"linear-gradient(96.86deg, rgba(83, 242, 147, 0.8) 18.88%, rgba(158, 255, 0, 0.8) 125.77%)",
			},
			{
				name: "manage cables subscription",
				type: "link",
				link: `/${params?.page}/cables`,
				color: "linear-gradient(90deg, #DE0DE2 16.14%, #0E102D 101.45%)",
				textColor: "white",
			},
			{
				name: "manage bills plans",
				type: "link",
				link: `/${params?.page}/electricity`,
				color: "linear-gradient(96.86deg, #53F293 18.88%, #9EFF00 125.77%)",
			},
			{
				name: "manage education",
				type: "link",
				link: `/${params?.page}/education`,
				color:
					"linear-gradient(90deg, rgba(228, 51, 105, 0.7) 16.14%, rgba(194, 14, 25, 0.7) 101.45%)",
			},
		];

	useEffect(() => {
		getBillerData("husmo");
		getBillerData("vtpass");
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	return (
		<div className="bg-white aboutScreen">
			<Container>
				<div className="row mx-0 g-2 g-md-4 py-4 py-md-5">
					{controlsTab?.map((item, i) => (
						<div className="col-6 col-md-4 productCard" key={i}>
							<span
								onClick={() => {
									if (item?.type === "link") {
										navigate(item?.link);
									} else if (item?.type === "button") {
									}
								}}
								className="d-flex align-items-center justify-content-center text2 myCursor text-decoration-none h-100 eachProduct fontReduceBig textTrunc p-2 p-md-0 py-3 py-md-0 h-100"
								style={{
									background: item?.color,
									borderRadius: "30px",
									color: item?.textColor ? item?.textColor : "#000",
								}}>
								<span className="textTrunc fontInherit">{item?.name}</span>
							</span>
						</div>
					))}
				</div>
			</Container>
		</div>
	);
};

export default Controls;
