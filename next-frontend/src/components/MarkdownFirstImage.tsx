import { ComponentPropsWithoutRef } from "react";
import { Image, Card } from "@chakra-ui/react";
import { extractLinkFromMarkdown } from "@/lib/markdown/extractLinkFromMarkdown";

type CardRootProps = ComponentPropsWithoutRef<typeof Card.Root>;

type MarkdownFirstImageProps = {
  content: string | null;
  alt?: string;
} & Omit<CardRootProps, "content">;

export const MarkdownFirstImage = ({
  content,
  alt = "Image",
  ...cardRootProps
}: MarkdownFirstImageProps) => {
  const image = extractLinkFromMarkdown(content);

  if (!image) return null;

  return (
    <Card.Root maxWidth="md" {...cardRootProps}>
      <Card.Body justifyContent="center">
        <Image src={image.url} alt={alt} maxW="xs" borderRadius="md" />
      </Card.Body>
    </Card.Root>
  );
};

export default MarkdownFirstImage;
