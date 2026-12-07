import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import LocalDrinkIcon from "@mui/icons-material/LocalDrink";
import LocalFireDepartmentIcon from "@mui/icons-material/LocalFireDepartment";
import PriorityHighIcon from "@mui/icons-material/PriorityHigh";
import SavedSearchOutlined from "@mui/icons-material/SavedSearchOutlined";
import SearchIcon from "@mui/icons-material/Search";
import StreamIcon from "@mui/icons-material/Stream";
import SwipeOutlinedIcon from "@mui/icons-material/SwipeOutlined";
import VolunteerActivismIcon from "@mui/icons-material/VolunteerActivism";
import VolunteerActivismOutlinedIcon from "@mui/icons-material/VolunteerActivismOutlined";
import React from "react";
import type { IngredientName } from "../../data/pokemons";
import type { MainSkillName } from "../../util/MainSkill";
import BerryZoneIcon from "../Resources/BerryZoneIcon";
import CandyIcon from "../Resources/CandyIcon";
import CookingAdvanceIcon from "../Resources/CookingAdvanceIcon";
import CookingAssistIcon from "../Resources/CookingAssistIcon";
import DreamShardIcon from "../Resources/DreamShardIcon";
import HyperCutterIcon from "../Resources/HyperCutterIcon";
import IngredientDrawIcon from "../Resources/IngredientDrawIcon";
import IngredientsIcon from "../Resources/IngredientsIcon";
import PotIcon from "../Resources/PotIcon";
import SuperLuckIcon from "../Resources/SuperLuckIcon";
import IngredientIcon from "./IngredientIcon";

const MainSkillIcon = React.memo(
	({
		mainSkill,
		second,
		firstIngredient,
	}: {
		mainSkill: MainSkillName;
		second?: boolean;
		firstIngredient?: IngredientName;
	}) => {
		// Handle Versatile
		if (mainSkill === "Versatile") {
			if (second) {
				return <CandyIcon fontSize="small" />;
			}

			throw new Error("Versatile couldn't be specified for first skill");
		}

		switch (mainSkill) {
			case "Charge Energy S":
			case "Charge Energy S (Moonlight)":
				return (
					<FavoriteBorderIcon sx={{ color: "#ff88aa" }} fontSize="small" />
				);
			case "Energy for Everyone S":
				return (
					<VolunteerActivismIcon sx={{ color: "#ff88aa" }} fontSize="small" />
				);
			case "Energy for Everyone S (Lunar Blessing)":
				if (second !== true) {
					return (
						<VolunteerActivismIcon sx={{ color: "#ff88aa" }} fontSize="small" />
					);
				} else {
					return <LocalFireDepartmentIcon sx={{ color: "#ff944b" }} />;
				}
			case "Energy for Everyone S (Berry Juice)":
				if (second !== true) {
					return (
						<VolunteerActivismIcon sx={{ color: "#ff88aa" }} fontSize="small" />
					);
				} else {
					return <LocalDrinkIcon sx={{ color: "#39e17aff" }} />;
				}
			case "Energizing Cheer S":
			case "Energizing Cheer S (Nuzzle)":
				return (
					<VolunteerActivismOutlinedIcon
						sx={{ color: "#ff88aa" }}
						fontSize="small"
					/>
				);
			case "Energizing Cheer S (Heal Pulse)":
				if (second === true) {
					return <SearchIcon sx={{ color: "#66cc66" }} fontSize="small" />;
				} else {
					return (
						<VolunteerActivismOutlinedIcon
							sx={{ color: "#ff88aa" }}
							fontSize="small"
						/>
					);
				}
			case "Charge Strength M":
			case "Charge Strength M (Bad Dreams)":
			case "Charge Strength S":
			case "Charge Strength S (Random)":
			case "Charge Strength S (Stockpile)":
			case "Berry Burst":
			case "Berry Burst (Disguise)":
			case "Berry Burst (Draco Meteor)":
				return <LocalFireDepartmentIcon sx={{ color: "#ff944b" }} />;
			case "Dream Shard Magnet S":
			case "Dream Shard Magnet S (Random)":
				return <DreamShardIcon />;
			case "Dream Shard Magnet S (Aura Sphere)":
				if (second !== true) {
					return <DreamShardIcon />;
				} else {
					return <LocalFireDepartmentIcon sx={{ color: "#ff944b" }} />;
				}
			case "Extra Helpful S":
			case "Skillful Help S":
				return <SearchIcon sx={{ color: "#66cc66" }} fontSize="small" />;
			case "Helper Boost":
				return (
					<SavedSearchOutlined sx={{ color: "#66cc66" }} fontSize="small" />
				);
			case "Ingredient Magnet S (Plus)":
				if (second !== true) {
					return <IngredientsIcon fontSize="small" />;
				} else {
					return <IngredientIcon name={firstIngredient ?? "apple"} />;
				}
			case "Ingredient Magnet S (Present)":
				if (second !== true) {
					return <IngredientsIcon fontSize="small" />;
				} else {
					return <CandyIcon fontSize="small" />;
				}
			case "Ingredient Magnet S":
				return <IngredientsIcon fontSize="small" />;
			case "Ingredient Draw S":
				return (
					<IngredientDrawIcon
						fontSize="small"
						firstIngredient={firstIngredient ?? "avocado"}
					/>
				);
			case "Ingredient Draw S (Hyper Cutter)":
				return <HyperCutterIcon fontSize="small" />;
			case "Ingredient Draw S (Super Luck)":
				if (second !== true) {
					return <SuperLuckIcon fontSize="small" />;
				} else {
					return <DreamShardIcon />;
				}
			case "Cooking Assist S":
				return <CookingAssistIcon />;
			case "Cooking Assist S (Bulk Up)":
				if (second !== true) {
					return <IngredientsIcon />;
				} else {
					return (
						<PriorityHighIcon sx={{ color: "#ff0000" }} fontSize="small" />
					);
				}
			case "Cooking Power-Up S":
				return <PotIcon sx={{ color: "#886666" }} fontSize="small" />;
			case "Cooking Advance S":
				return <CookingAdvanceIcon fontSize="small" />;
			case "Cooking Advance S (Mystical Fire)":
				if (second !== true) {
					return <PotIcon sx={{ color: "#886666" }} fontSize="small" />;
				} else {
					return (
						<PriorityHighIcon sx={{ color: "#ff0000" }} fontSize="small" />
					);
				}
			case "Cooking Power-Up S (Minus)":
				if (second !== true) {
					return <PotIcon sx={{ color: "#886666" }} fontSize="small" />;
				} else {
					return (
						<VolunteerActivismOutlinedIcon
							sx={{ color: "#ff88aa" }}
							fontSize="small"
						/>
					);
				}
			case "Tasty Chance S":
				return <PriorityHighIcon sx={{ color: "#ff0000" }} fontSize="small" />;
			case "Metronome":
				return <SwipeOutlinedIcon sx={{ color: "#999" }} fontSize="small" />;
			case "Skill Copy":
			case "Skill Copy (Mimic)":
			case "Skill Copy (Transform)":
				return <StreamIcon sx={{ color: "#999" }} fontSize="small" />;
			case "Berry Zone":
				return <BerryZoneIcon fontSize="small" />;
			case "Berry Zone (Psystrike)":
				if (second === true) {
					return <BerryZoneIcon fontSize="small" />;
				} else {
					return <LocalFireDepartmentIcon sx={{ color: "#ff944b" }} />;
				}
			default:
				return <>ー</>;
		}
	},
);

export default MainSkillIcon;
