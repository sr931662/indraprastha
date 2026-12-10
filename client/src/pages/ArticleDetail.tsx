import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { motion, useScroll, useSpring } from "framer-motion";
import { Seo } from "@/components/layout/Seo";
import { PageTransition, Stagger } from "@/motion";
import {
  Breadcrumbs,
  CtaBand,
  Figure,
  SafeImage,
  Section,
  SectionHead,
} from "@/components/ui/Blocks";
import { ButtonLink, IconButton } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Chips";
import { EmptyState, SectionLoader } from "@/components/ui/Feedback";
import { BlogCard } from "@/components/cards";
import { useBlogPost, useBlogPosts } from "@/hooks";
import { formatDate, initials } from "@/lib/format";
import { imagePool } from "@/data/site";
import { toast } from "@/store/toasts";

/** Thin progress bar driven by the article's own scroll range. */
function ReadingProgress({ target }: { target: React.RefObject<HTMLElement | null> }) {
  const { scrollYProgress } = useScroll({ target, offset: ["start start", "end end"] });
  const width = useSpring(scrollYProgress, { stiffness: 180, damping: 30, mass: 0.4 });

  return (
    <motion.div
      className="read-progress"
      style={{ scaleX: width, transformOrigin: "0 50%", width: "100%" }}
    />
  );
}

export default function ArticleDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: post, isPending, isError } = useBlogPost(id);
  const { data: allPosts } = useBlogPosts();
  const articleRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const related = useMemo(() => {
    if (!post || !allPosts) return [];
    const same = allPosts.filter((p) => p.id !== post.id && p.category === post.category);
    const filler = allPosts.filter((p) => p.id !== post.id && !same.includes(p));
    return [...same, ...filler].slice(0, 3);
  }, [post, allPosts]);

  const neighbours = useMemo(() => {
    if (!post || !allPosts?.length) return null;
    const index = allPosts.findIndex((p) => p.id === post.id);
    if (index === -1) return null;
    return {
      prev: allPosts[(index - 1 + allPosts.length) % allPosts.length]!,
      next: allPosts[(index + 1) % allPosts.length]!,
    };
  }, [post, allPosts]);

  if (isPending) return <SectionLoader label="Loading article" />;

  if (isError || !post) {
    return (
      <PageTransition>
        <Seo title="Article not found" description="That article could not be found." noIndex />
        <Section>
          <h1 className="sr-only">Not found</h1>
          <EmptyState
            level={2}
            title="Article not found"
            message="That article does not exist or has been unpublished."
          />
          <div className="text-center mt-8">
            <ButtonLink to="/journal" variant="primary" icon="arrow-right">
              Back to the journal
            </ButtonLink>
          </div>
        </Section>
      </PageTransition>
    );
  }

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      toast.success("Link copied", "Share it wherever you like.");
    } catch {
      toast.show("Copy the link", window.location.href);
    }
  };

  return (
    <PageTransition>
      <Seo
        title={post.title}
        description={post.excerpt}
        path={`/journal/${post.id}`}
        image={post.cover}
        type="article"
      />

      <ReadingProgress target={articleRef} />

      <article ref={articleRef}>
        <section
          className="section"
          style={{ paddingTop: "calc(var(--nav-h) + 48px)", paddingBottom: 0 }}
        >
          <div className="container">
            <Breadcrumbs
              center
              items={[{ label: "Journal", to: "/journal" }, { label: post.category }]}
            />

            <motion.div
              className="article-head"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            >
              <Eyebrow>{post.category}</Eyebrow>
              <h1>{post.title}</h1>
              <div className="article-meta">
                <span className="article-author">
                  <span className="article-author__avatar">{initials(post.author)}</span>
                  <span>
                    {post.author}
                    <br />
                    <span className="small">{post.authorRole}</span>
                  </span>
                </span>
                <span className="blog-card__meta">
                  <span>{formatDate(post.date)}</span>
                  <span className="dot" />
                  <span>{post.readTime} min read</span>
                </span>
              </div>
            </motion.div>

            <motion.div
              className="article-hero-media"
              initial={{ opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
            >
              <SafeImage src={post.cover} alt={post.title} loading="eager" />
            </motion.div>
          </div>
        </section>

        <Section>
          <div className="article-body detail-body">
            {post.body.map((block, index) => {
              const node =
                block.type === "h2" ? (
                  <h2 key={index}>{block.text}</h2>
                ) : block.type === "h3" ? (
                  <h3 key={index}>{block.text}</h3>
                ) : (
                  <p key={index}>{block.text}</p>
                );

              if (index === 4) {
                return (
                  <div key={index}>
                    {node}
                    <Figure
                      src={imagePool.blueprint1}
                      alt="Technical drawing detail"
                      caption="Illustrative photograph"
                    />
                  </div>
                );
              }
              return node;
            })}

            <div className="share-row">
              <span className="label">Share this article</span>
              <IconButton name="linkedin" label="Share on LinkedIn" onClick={share} />
              <IconButton name="twitter" label="Share on X" onClick={share} />
              <IconButton name={copied ? "check" : "share"} label="Copy link" onClick={share} />
            </div>
          </div>
        </Section>
      </article>

      <Section tone="tint">
        <SectionHead
          eyebrow="Keep reading"
          title="Related articles"
          action={
            <ButtonLink to="/journal" variant="ghost" icon="arrow-right">
              All articles
            </ButtonLink>
          }
        />
        <Stagger className="blog-grid">
          {related.map((item) => (
            <BlogCard key={item.id} post={item} />
          ))}
        </Stagger>

        {neighbours ? (
          <div className="next-prev">
            <Link to={`/journal/${neighbours.prev.id}`}>
              <span className="dir">Previous</span>
              <span className="name">{neighbours.prev.title}</span>
            </Link>
            <Link to={`/journal/${neighbours.next.id}`}>
              <span className="dir">Next</span>
              <span className="name">{neighbours.next.title}</span>
            </Link>
          </div>
        ) : null}
      </Section>

      <CtaBand
        eyebrow="Talk to us"
        title="Have a question about your own project?"
        body="The people who write these articles are the people who will answer your call."
        primary={{ label: "Discuss Your Project", to: "/contact" }}
        secondary={{ label: "Our expertise", to: "/expertise" }}
      />
    </PageTransition>
  );
}
