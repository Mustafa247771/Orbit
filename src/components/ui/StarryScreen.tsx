import {
  cloneElement,
  useRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import {
  RefreshControl,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from "react-native";
import Animated, {
  useAnimatedScrollHandler,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import colors from "@/theme/colors";

import { InteractiveStarField, type StarPointer } from "./InteractiveStarField";
import type { HeaderPart } from "./ScreenHeader";

export type ScreenRefresh = { refreshing: boolean; onRefresh: () => void };

type HeaderElement = ReactElement<{ part?: HeaderPart }>;

type ScrollOptions = {
  /** Pull-to-refresh with the shared tint. */
  refresh?: ScreenRefresh;
  edgeToEdge?: boolean;
  scrollY?: SharedValue<number>;
  scrollRef?: RefObject<Animated.ScrollView | null>;
};

type StarryScreenProps = {
  children: ReactNode;
  overlay?: ReactNode;
  /**
   * The screen's `<ScreenHeader />` (or a wrapper that forwards `part`). Its bar
   * stays pinned at the top; its title scrolls with the content. With
   * `scroll={false}` only the bar is drawn here: the screen renders
   * `part="title"` at the top of its own list.
   */
  header?: HeaderElement;
} & (
  | ({ scroll?: true } & ScrollOptions)
  // The screen hosts its own list (e.g. a FlatList) over the same background
  // and handles its own bottom padding and refresh.
  | { scroll: false }
);

const clamp = (value: number) => Math.max(0, Math.min(1, value));

function StarryScroll({
  children,
  header,
  refresh,
  edgeToEdge = false,
  scrollY,
  scrollRef,
}: ScrollOptions & { children: ReactNode; header?: HeaderElement }) {
  const insets = useSafeAreaInsets();
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY?.set(event.contentOffset.y);
  });

  return (
    <Animated.ScrollView
      ref={scrollRef}
      onScroll={onScroll}
      scrollEventThrottle={16}
      refreshControl={
        refresh ? (
          <RefreshControl
            refreshing={refresh.refreshing}
            onRefresh={refresh.onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        ) : undefined
      }
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={{
        // The pinned bar above already clears the status bar.
        paddingTop: edgeToEdge || header ? 0 : insets.top,
        paddingBottom: insets.bottom + 120,
      }}
    >
      {header ? cloneElement(header, { part: "title" }) : null}
      {children}
    </Animated.ScrollView>
  );
}

export function StarryScreen(props: StarryScreenProps) {
  const insets = useSafeAreaInsets();
  const pointer = useRef<StarPointer>({ active: false, x: 0.5, y: 0.5 });
  const size = useRef({ width: 1, height: 1 });

  const track = ({ nativeEvent }: GestureResponderEvent) => {
    pointer.current = {
      active: true,
      x: clamp(nativeEvent.pageX / size.current.width),
      y: clamp(nativeEvent.pageY / size.current.height),
    };
  };
  const release = () => {
    pointer.current.active = false;
  };
  const measure = ({ nativeEvent }: LayoutChangeEvent) => {
    size.current = nativeEvent.layout;
  };

  return (
    <View
      className="flex-1 bg-space"
      onLayout={measure}
      onTouchStart={track}
      onTouchMove={track}
      onTouchEnd={release}
    >
      <View pointerEvents="none" className="absolute inset-0">
        <InteractiveStarField pointer={pointer} />
      </View>
      {props.header ? (
        <View style={{ paddingTop: insets.top }}>
          {cloneElement(props.header, { part: "bar" })}
        </View>
      ) : null}
      {props.scroll === false ? (
        <View className="flex-1">{props.children}</View>
      ) : (
        <StarryScroll {...props} />
      )}
      {props.overlay}
    </View>
  );
}
