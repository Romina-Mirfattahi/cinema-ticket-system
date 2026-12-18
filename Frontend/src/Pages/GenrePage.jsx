import { useParams } from "react-router-dom";
import MovieCatalog from "../MovieCatalog";

export default function GenrePage() {
  const { label = "" } = useParams();
  return <MovieCatalog key={label} genre={label} />;
}
