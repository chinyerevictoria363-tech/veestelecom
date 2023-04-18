import React, { useContext, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Container } from "reactstrap";
import { AddNewFund, BillerFundingHistory } from ".";
import { GlobalState } from "../../Data/Context";
import { Buttons } from "../../Utils";

const BillerInventory = () => {
	let { setStateName } = useContext(GlobalState),
		{ id } = useParams();

	useEffect(() => {
		setStateName(`${id} inventory`);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [id]);

	let [isOpen, setIsOpen] = useState(false),
		toggle = () => {
			setIsOpen(!isOpen);
		};
	return (
		<div className="bg-white aboutScreen">
			<Container className="py-5">
				<Buttons
					title={"add funding"}
					css="btn-primary1 text-capitalize py-3 px-4 px-lg-5"
					width={"w-25 w25"}
					onClick={toggle}
					style={{ borderRadius: "30px" }}
				/>
				<BillerFundingHistory />
			</Container>
			<AddNewFund isOpen={isOpen} toggle={toggle} />
		</div>
	);
};

export default BillerInventory;
