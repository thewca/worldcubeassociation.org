import React, { useCallback, useMemo } from 'react';
import {
  Button,
  Container,
  Dropdown,
  Grid, Header, Icon, Label, Menu, Message, Segment,
} from 'semantic-ui-react';
import useHash from '../lib/hooks/useHash';
import ConfirmProvider from '../lib/providers/ConfirmProvider';
import PanelPages from '../components/Panel/PanelPages';
import WCAQueryClientProvider from '../lib/providers/WCAQueryClientProvider';
import { MIGRATED_PANEL_PAGES } from '../lib/wca-data.js.erb';
import { nextPanelPageUrl } from '../lib/requests/routes.js.erb';

function MigratedPageNotice({ panelId, pageId, pageName }) {
  return (
    <Message info>
      <Message.Header>{pageName}</Message.Header>
      <p>This panel page has moved to the new WCA website.</p>
      <Button
        as="a"
        primary
        href={`${nextPanelPageUrl(panelId, pageId)}${window.location.search}`}
      >
        {`Open ${pageName}`}
      </Button>
    </Message>
  );
}

export default function PanelTemplate({
  panelId,
  heading,
  pages,
  pageNotifications,
  loggedInUserId,
}) {
  const [hash, setHash] = useHash();
  const isMigratedHash = MIGRATED_PANEL_PAGES.includes(hash);

  const SelectedComponent = useMemo(() => {
    const selectedMenuIndex = pages.findIndex((page) => page === hash);
    if (selectedMenuIndex === -1) {
      setHash(pages[0]);
      return () => null;
    }
    if (isMigratedHash) {
      return () => null;
    }
    const selectedSection = PanelPages[hash];
    if (selectedSection.component) {
      return selectedSection.component;
    }
    window.open(selectedSection.link);
    return () => null;
  }, [pages, hash, setHash, isMigratedHash]);

  const menuOptions = useMemo(() => (pages.map(
    (page) => ({
      id: page,
      isMigrated: MIGRATED_PANEL_PAGES.includes(page),
      notification: pageNotifications?.[page],
      ...PanelPages[page],
    }),
  )), [pages, pageNotifications]);

  const handleDropdownSelect = useCallback((menuOption) => {
    if (!menuOption) return;
    if (menuOption.isMigrated) {
      window.location.assign(
        `${nextPanelPageUrl(panelId, menuOption.id)}${window.location.search}`,
      );
    } else if (menuOption.component) {
      setHash(menuOption.id);
    } else {
      window.open(menuOption.link);
    }
  }, [panelId, setHash]);

  return (
    <WCAQueryClientProvider>
      <Container fluid>
        <Header as="h1">{heading}</Header>
        <Grid>
          <Grid.Column only="computer" computer={4}>
            <Menu vertical fluid>
              {menuOptions.map((menuOption) => {
                const isExternalLink = !menuOption.component && !menuOption.isMigrated;
                const itemContent = (
                  <>
                    {isExternalLink && <Icon name="external alternate" />}
                    {menuOption.notification !== undefined && (
                    <Label color={menuOption.notification === 0 ? 'green' : 'red'}>
                      {menuOption.notification}
                    </Label>
                    )}
                    {menuOption.name}
                  </>
                );

                if (menuOption.isMigrated) {
                  return (
                    <Menu.Item
                      key={menuOption.id}
                      as="a"
                      href={`${nextPanelPageUrl(panelId, menuOption.id)}${window.location.search}`}
                      name={menuOption.name}
                      active={menuOption.id === hash}
                    >
                      {itemContent}
                    </Menu.Item>
                  );
                }

                return (
                  <Menu.Item
                    key={menuOption.id}
                    name={menuOption.name}
                    active={menuOption.id === hash}
                    onClick={() => (
                      menuOption.component
                        ? setHash(menuOption.id)
                        : window.open(menuOption.link)
                    )}
                  >
                    {itemContent}
                  </Menu.Item>
                );
              })}
            </Menu>
          </Grid.Column>

          <Grid.Column stretched computer={12} mobile={16} tablet={16}>
            <Segment>
              <Grid container padded>
                <Grid.Row only="tablet mobile">
                  <Dropdown
                    inline
                    options={menuOptions.map((menuOption) => ({
                      key: menuOption.id,
                      text: menuOption.name,
                      value: menuOption.id,
                      icon: !menuOption.component && !menuOption.isMigrated && 'external alternate',
                      label: menuOption.notification && ({
                        color: 'red',
                        content: menuOption.notification,
                      }),
                    }))}
                    value={hash}
                    onChange={(_, { value }) => handleDropdownSelect(
                      menuOptions.find((option) => option.id === value),
                    )}
                  />
                </Grid.Row>
                {/* TODO: Fix the Grid.Row by removing CSS style and using appropriate props from
                        semantic-ui */}
                <Grid.Row style={{ margin: 0 }}>
                  <div style={{ width: '100%' }}>
                    <ConfirmProvider>
                      {isMigratedHash ? (
                        <MigratedPageNotice
                          panelId={panelId}
                          pageId={hash}
                          pageName={PanelPages[hash]?.name}
                        />
                      ) : (
                        <SelectedComponent loggedInUserId={loggedInUserId} />
                      )}
                    </ConfirmProvider>
                  </div>
                </Grid.Row>
              </Grid>
            </Segment>
          </Grid.Column>
        </Grid>
      </Container>
    </WCAQueryClientProvider>
  );
}
